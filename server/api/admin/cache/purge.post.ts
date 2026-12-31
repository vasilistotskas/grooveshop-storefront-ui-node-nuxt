import { z } from 'zod'
import { useStorage } from 'nitropack/runtime'
import { normalizeBaseKey } from 'unstorage'
import { createError, defineEventHandler, readValidatedBody } from 'nuxt/server'

/**
 * Admin cache purge endpoint, called by the Django admin's
 * CacheService to invalidate Nitro SSR cache entries that mirror
 * Django data.
 *
 * Auth: shared-secret header `X-Cache-Purge-Token` (timing-safe compare).
 *
 * Body:
 *   {
 *     patterns: string[]  // glob patterns; trailing `*` is implicit when stripped
 *     builderDocuments?: string[] // page builder documents that changed (`template:home`,
 *                         // `page:summer-sale`, `group:header`, `theme`): the pages that
 *                         // draw them are purged, see `builderDocumentMatchers`; for a
 *                         // page or template, the store's cached record data first
 *                         // (`builderRecordDataMatchers`)
 *     dryRun?: boolean    // default false
 *     host?: string       // scope to one tenant's keys (see bodySchema)
 *     tenantConfig?: boolean // default false: the purge follows a change to the
 *                         // store's tenant config (its settings or feature
 *                         // switches); only then is the tenant config dropped
 *                         // and the cache epoch moved (see bodySchema)
 *   }
 *
 * Response:
 *   {
 *     matched: number     // total keys matched across patterns
 *     deleted: number     // keys actually removed (== matched unless dryRun)
 *     blocked: number     // matched keys filtered out by the deny list
 *     dryRun: boolean
 *   }
 *
 * A removal or an epoch write that did not reach Redis is sent again for
 * `PURGE_REPEAT_LIMIT_MS`. One that still did not makes the answer a 503 whose
 * `data` adds `keysLeft` and `epochsLeft`, never a 200: Django keeps the pages
 * and builder documents it queued only for an answer that is not one.
 *
 * Notes:
 *   - Patterns may be supplied either with or without the unstorage
 *     mount prefix (`cache:`). Both forms are accepted; the `cache:`
 *     prefix is stripped before delegating to `useStorage('cache')`.
 *   - Only the trailing `*` glob is honored. Mid-pattern globs are
 *     translated to a regex post-filter so callers can do
 *     `cache:nitro:handlers:Foo*` AND e.g. `cache:nitro:handlers:*Bar*`.
 */

const PROTECTED_FRAGMENTS = [
  'session:',
  'throttle:',
  'rate-limit:',
  'health:',
  'circuit_breaker:',
  'bull:',
] as const

/** How long Django waits for the answer (`request_purge`, `core/cache/nuxt.py`). */
const DJANGO_PURGE_TIMEOUT_MS = 5_000

/** What the rest of a purge and the way back take of that. */
const PURGE_ANSWER_MARGIN_MS = 500

/**
 * How long after it arrived a purge still sends again what Redis did not take.
 * An attempt that starts just before this fails within
 * `REDIS_SILENCE_LIMIT_MS`, so Django still hears the answer.
 */
export const PURGE_REPEAT_LIMIT_MS = DJANGO_PURGE_TIMEOUT_MS - REDIS_SILENCE_LIMIT_MS - PURGE_ANSWER_MARGIN_MS

const bodySchema = z.object({
  patterns: z.array(z.string().min(1)).max(64).default([]),
  // The builder documents whose pages must be re-rendered. Django names the
  // documents; which keys draw them is the storefront's to know.
  builderDocuments: z.array(z.string().min(1).max(100)).max(64).default([]),
  dryRun: z.boolean().optional().default(false),
  // The purging tenant's storefront host. When present, only keys
  // belonging to that tenant are purged, so a merchant's purge cannot
  // evict another store's SSR cache. Ownership is decided by
  // `cacheKeyBelongsToHost`, which knows the shape Nitro gives the host
  // in each cache family (handlers, route renders, cached functions) —
  // matching a single shape is how tenant purges once cleared the API
  // handlers but never the rendered pages or the sitemap feeds.
  // Omitted for a deliberately platform-wide purge.
  host: z.string().min(1).optional(),
  // The purge follows a change to the store's tenant config (its settings
  // or feature switches). Only then are the tenant configs dropped and the
  // store's cache epoch moved, which orphans EVERYTHING cached for it
  // (pages, payloads, handlers) and not just what the patterns name. An
  // ordinary purge (a product edit, a nightly task) must never do that.
  tenantConfig: z.boolean().optional().default(false),
})
  .refine(body => body.patterns.length > 0 || body.builderDocuments.length > 0, {
    message: 'A purge names patterns or builder documents',
  })
  // Builder documents belong to one store: its epoch moves between the data
  // and the pages (`moveBuilderEpoch`), so a render in flight does not store
  // a page of the old records. Without the store there is no epoch to move,
  // and the pages of every store would go unprotected.
  .refine(body => body.builderDocuments.length === 0 || body.host !== undefined, {
    message: 'Builder documents are purged for one store host',
    path: ['host'],
  })

function isProtected(key: string): boolean {
  return PROTECTED_FRAGMENTS.some(f => key.includes(f))
}

function patternToMatcher(pattern: string): PurgeMatcher {
  const stripped = pattern.startsWith('cache:') ? pattern.slice('cache:'.length) : pattern
  const star = stripped.indexOf('*')
  if (star === -1) {
    return { prefix: stripped }
  }
  if (star === stripped.length - 1) {
    return { prefix: stripped.slice(0, -1) }
  }
  // Mid-pattern glob — fall back to regex post-filter against the
  // shortest deterministic prefix.
  const prefix = stripped.slice(0, star)
  const escaped = stripped
    .split('*')
    .map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*')
  const regex = new RegExp(`^${escaped}$`)
  return { prefix, accepts: key => regex.test(key) }
}

export default defineEventHandler(async (event) => {
  requireInternalToken(event, 'cache-purge')

  const body = await readValidatedBody(event, bodySchema)
  const started = performance.now()
  const repeatUntil = Date.now() + PURGE_REPEAT_LIMIT_MS
  const storage = useStorage('cache')
  // As the keys name the store (`requestTenantHost`), whatever case the
  // caller sends it in.
  const host = body.host === undefined ? undefined : tenantHostOf(body.host)
  // A purge that follows a change to the tenant config (`TenantConfig.features`
  // among it) drops the store's copy first, and what is rendered from it
  // moves to a new cache epoch, so a page re-rendered after this purge sees
  // the store's new features. A platform-wide purge (no host) does it for
  // every store. Any other purge leaves both alone.
  // What did not reach Redis however often it was sent. The purge goes on with
  // the rest, then fails.
  let keysLeft = 0
  const epochsLeft: string[] = []
  let lastFailure: unknown

  async function moveEpoch(epoch: string, move: () => Promise<void>): Promise<void> {
    try {
      await throughReconnect(move, repeatUntil)
    }
    catch (error) {
      epochsLeft.push(epoch)
      lastFailure = error
    }
  }

  if (!body.dryRun && body.tenantConfig) await moveEpoch('tenantConfig', () => invalidateTenantConfigs(host))
  // Before the map is dropped, so a read in flight cannot put the old one back.
  if (!body.dryRun && host) await moveEpoch('redirect', () => moveRedirectEpoch(host, body.patterns))

  let matched = 0
  let deleted = 0
  let blocked = 0
  let skippedForeignTenant = 0
  const visited = new Set<string>()

  // In order, each finished before the next: the record data a purged page
  // reads goes BEFORE the page, so a render after this purge cannot store
  // the old data again; between the two the store's builder epoch moves, so
  // a render in flight, which read the old data, does not store its page
  // either (`moveBuilderEpoch`). The answer waits for all of them.
  await purgeMatching([
    ...body.patterns.map(patternToMatcher),
    ...builderRecordDataMatchers(body.builderDocuments),
  ])
  if (!body.dryRun && host && body.builderDocuments.length > 0) await moveEpoch('builder', () => moveBuilderEpoch(host))
  await purgeMatching(builderDocumentMatchers(body.builderDocuments))

  async function purgeMatching(matchers: PurgeMatcher[]): Promise<void> {
    if (matchers.length === 0) return
    // ONE listing of the cache for every matcher of this phase, matched
    // here: a listing is a full SCAN of the keyspace, and one per matcher
    // (up to 64 patterns) took the purge past Django's 5 s timeout
    // (storefront #574). Each phase lists again, so the pages are listed
    // after the builder epoch moved.
    // A listing that fails leaves the phase undone, so the purge fails:
    // Django logs the failure instead of reading a purge that removed
    // nothing as done.
    let keys: string[]
    try {
      keys = await throughReconnect(() => storage.getKeys(), repeatUntil)
    }
    catch (error) {
      throw createError({
        status: 503,
        statusText: 'The cache could not be listed',
        cause: error,
      })
    }

    const doomed: string[] = []
    for (const { prefix, accepts } of matchers) {
      // The base the storage's own `getKeys(prefix)` lists under.
      const base = normalizeBaseKey(prefix)
      for (const key of keys) {
        if (visited.has(key)) continue
        if (base && !key.startsWith(base)) continue
        if (accepts && !accepts(key)) continue
        // Only a key this matcher actually claims is "seen": matchers
        // sharing a prefix (`routes:_:*index*`, `routes:_:*about*`) each
        // list the whole family, and marking a rejected key here would let
        // the first pattern hide it from every later one.
        visited.add(key)
        if (host && !cacheKeyBelongsToHost(key, host)) {
          skippedForeignTenant += 1
          continue
        }
        if (isProtected(key)) {
          blocked += 1
          continue
        }
        matched += 1
        doomed.push(key)
      }
    }
    if (body.dryRun) return

    // Removed a batch at a time, each batch's removals sent together, not
    // one round trip per key.
    for (let start = 0; start < doomed.length; start += CACHE_KEY_BATCH) {
      const batch = doomed.slice(start, start + CACHE_KEY_BATCH)
      const results = await Promise.allSettled(batch.map(key => throughReconnect(() => storage.removeItem(key), repeatUntil)))
      for (const result of results) {
        if (result.status === 'fulfilled') {
          deleted += 1
          continue
        }
        keysLeft += 1
        lastFailure = result.reason
      }
    }
  }

  const complete = keysLeft === 0 && epochsLeft.length === 0
  log[complete ? 'info' : 'warn']({
    tag: 'cache-purge',
    message: complete ? 'Completed' : 'Incomplete',
    patterns: body.patterns,
    builderDocuments: body.builderDocuments,
    host: host ?? null,
    matched,
    deleted,
    blocked,
    skippedForeignTenant,
    dryRun: body.dryRun,
    durationMs: Math.round(performance.now() - started),
    ...(!complete && { keysLeft, epochsLeft, error: lastFailure instanceof Error ? lastFailure.message : String(lastFailure) }),
  })

  if (!complete) {
    throw createError({
      status: 503,
      statusText: 'The cache purge is incomplete',
      data: { matched, deleted, blocked, keysLeft, epochsLeft },
    })
  }

  return { matched, deleted, blocked, dryRun: body.dryRun }
})
