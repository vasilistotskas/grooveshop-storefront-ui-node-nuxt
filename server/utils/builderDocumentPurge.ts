import { randomUUID } from 'node:crypto'
import { useStorage } from 'nitropack/runtime'
import type { RequestEvent } from 'nuxt/server'

/** Where the purge looks for keys (`prefix`, relative to the cache mount) and which of them it takes (`accepts`; every one under the prefix when absent). */
export interface PurgeMatcher {
  prefix: string
  accepts?: (key: string) => boolean
}

/** Where Nitro keeps the rendered pages (`routes`, the unnamed cached function `_`). */
const PAGE_KEY_PREFIX = 'nitro:routes:_:'

/**
 * The first segment of the key Nitro stores a rendered page under: the
 * pathname with every non-word character removed, cut to 16 characters, and
 * `index` for the site root and for a path that has none left (nitropack
 * `runtime/internal/cache.mjs`). The rest of the key is the hash of the path
 * and the vary headers (`index.il7asoJjJE:host.…`).
 */
function pageSegment(path: string): string {
  return path.replace(/\W/g, '').slice(0, 16) || 'index'
}

/** The segment a stored page key starts with, without its hash. */
const segmentOfKey = (key: string): string | undefined => key.split(':')[3]?.split('.')[0]

/**
 * The cached reads of a page's RECORDS (`server/utils/builderData/loaders.ts`,
 * `builderLinks.ts`), by the name Nitro stores each cached function under:
 * - `builderDataProduct`, `builderDataCategory`, `builderDataBlogPost`,
 *   `builderDataBlogCategory`, `builderDataPromotion`: the records and lists
 *   a page shows, which are what changed;
 * - `builderDataSlug`: the slugs a page's links are answered at, which a
 *   renamed record changes.
 * Left out: `builderDataMedia` (an image changes through the media library,
 * whose purge is the `builder` surface's, never through a record) and
 * `builderDataTargets` (the published pages, which only a release changes).
 */
const RECORD_DATA_FUNCTIONS = [
  'builderDataProduct',
  'builderDataCategory',
  'builderDataBlogPost',
  'builderDataBlogCategory',
  'builderDataPromotion',
  'builderDataSlug',
] as const

/**
 * The record data to drop BEFORE the pages of `documents` are purged. Django
 * names a page or template document in a purge because a record it shows
 * changed (`builder.data_purge`), so the data caches the page reads are as
 * stale as the page: purging only the page let the next render read the old
 * list from a 60s data cache and store it again for the page's 5 minutes.
 * Dropped first, in the same request, a render after the purge reads Django.
 *
 * A page or template document reads records, and so does a section group:
 * its menu links name products, categories and posts, whose slugs
 * `builderNavigationOf` reads through the same caches. Only the theme reads
 * none, so a purge of it alone drops no data. Scoped to the store by the
 * caller (`host`), like the pages.
 *
 * A page or menu render already in flight when the purge lands read the old
 * records; the store's builder epoch keeps it from storing its answer
 * (`moveBuilderEpoch`, `watchBuilderEpoch`).
 */
export function builderRecordDataMatchers(documents: readonly string[]): PurgeMatcher[] {
  return documents.some(document => builderPageKind(document) || parseBuilderDocumentKey(document).kind === 'group')
    ? RECORD_DATA_FUNCTIONS.map(name => ({ prefix: `nitro:functions:${name}:` }))
    : []
}

/**
 * What a change to builder documents must purge: the rendered pages that
 * draw them, and the chrome's menus when a section group changed. Django
 * names the documents (`template:home`, `page:summer-sale`, `group:header`,
 * `theme`); the storefront knows its own routes, so it alone turns a
 * document into keys (`builderDocumentPath`, every locale's prefix).
 *
 * A template the page of every record draws (`builderDocumentRecord`) purges
 * them all: each key whose segment starts with that of the route the records
 * are served under (`RECORD_ROUTES`), in every locale. The products' route is
 * the start of their lists' too, so those go with them. One no link can name
 * (`builderDocumentOutlet`: a message, an address nobody serves) purges
 * nothing: no cache holds its pages. Nor does one hold a private page
 * (`PRIVATE_PAGES`), only its preview in the editor, which is what its template
 * purges.
 *
 * Takes more, never less: a document that no page draws alone (a section
 * group, the theme, a template of no route) is drawn by every page, so it
 * purges them all. A page's segment is cut to 16 characters, so two long
 * paths may share one; both go. The purge is scoped to the store by its
 * caller (`host`), so none of this reaches another store.
 */
export function builderDocumentMatchers(documents: readonly string[]): PurgeMatcher[] {
  const records = documents.flatMap(key => builderDocumentRecord(key) ?? [])
  const paths = documents
    .filter(key => builderDocumentRecord(key) === undefined && (builderDocumentOutlet(key) === undefined || builderDocumentPrivate(key)))
    .map(key => builderDocumentPrivate(key) ? builderDocumentOutlet(key) : builderDocumentPath(key))
  const matchers: PurgeMatcher[] = []
  if (documents.some(key => parseBuilderDocumentKey(key).kind === 'group')) {
    matchers.push({ prefix: 'nitro:handlers:builderChrome' })
  }
  if (paths.includes(undefined)) {
    return [...matchers, { prefix: PAGE_KEY_PREFIX }]
  }
  const segments = new Set(paths.flatMap(path => withLocalePrefixes(path!)).map(pageSegment))
  const recordPrefixes = records.flatMap(kind => RECORD_ROUTES[kind]).flatMap(route => withLocalePrefixes(route)).map(pageSegment)
  if (segments.size > 0 || recordPrefixes.length > 0) {
    matchers.push({
      prefix: PAGE_KEY_PREFIX,
      accepts: (key) => {
        const segment = segmentOfKey(key) ?? ''
        return segments.has(segment) || recordPrefixes.some(prefix => segment.startsWith(prefix))
      },
    })
  }
  return matchers
}

/** The first segment of a store's builder epoch key; `builderEpochKey` adds the store. */
const BUILDER_EPOCH_KEY = 'builder-epoch'

/** Where the store's builder epoch is kept, on the cache mount. */
export const builderEpochKey = (host: string): string => `${BUILDER_EPOCH_KEY}:${tenantHostOf(host)}`

/**
 * The store's builder epoch: an opaque value a builder purge replaces, `''`
 * before the first. Read from the shared storage on every call, never from a
 * copy in memory: a pod that has not seen the purge must still see it move.
 */
export async function readBuilderEpoch(host: string): Promise<string> {
  return String(await useStorage('cache').getItem(builderEpochKey(host)) ?? '')
}

/**
 * The builder epoch of the store as this request STARTED, read from the
 * shared storage once per request and kept on its context, whoever asks
 * first: the watch below (`watchBuilderEpoch`) and the keys of the record
 * reads (`recordCacheKey`) share it. `undefined` when the storage cannot be
 * read, which never fails the request.
 *
 * It is a key because Nitro shares one in-flight call of a cached function
 * between callers of one key: a render that starts after a purge has the new
 * epoch, so it asks for a key no read begun before the purge can hold.
 */
export function builderEpochOf(event: Pick<RequestEvent, 'context'>): Promise<string | undefined> {
  event.context.builderEpoch ??= epochOrUndefined(requestTenantHost(event))
  return event.context.builderEpoch
}

/**
 * Starts watching a store for a builder purge. The returned function says
 * whether one landed since: a render that read records before the purge
 * dropped them must not store its answer (`builder-render-epoch` for pages,
 * `navigation.get` for the menus).
 *
 * Storage that cannot be read never fails the render (the page cache itself
 * renders on when it cannot read). A start that was read and an answer that
 * cannot be compared report a purge, since one may have landed unseen. A start
 * that was not read reports one only if the storage answers at the end: it came
 * back, and a purge may have landed meanwhile. While it stays away nothing is
 * reported: the answer cannot be stored, and refusing it would make Nitro
 * render again for each request that shared the render (`no-store` is not
 * shared), for every page as long as Redis is away.
 */
export async function watchBuilderEpoch(event: Pick<RequestEvent, 'context'>): Promise<() => Promise<boolean>> {
  const started = await builderEpochOf(event)
  const host = requestTenantHost(event)
  return async () => {
    const answered = await epochOrUndefined(host)
    return started === undefined ? answered !== undefined : answered !== started
  }
}

/** The store's builder epoch, or `undefined` when the shared storage cannot be read. */
async function epochOrUndefined(host: string): Promise<string | undefined> {
  try {
    return await readBuilderEpoch(host)
  }
  catch (error) {
    const { name, message } = error instanceof Error ? error : new Error(String(error))
    // Every page render and builder read asks, so an outage of the storage would say it once for each.
    warnRepeating(`builder-epoch:${host}:${name}`, {
      tag: 'builder-epoch',
      message: 'builder epoch unreadable, the render goes on',
      host,
      error: message,
    })
    return undefined
  }
}

/**
 * Give the store a new builder epoch. A builder purge writes it after it drops
 * the store's record data and before it drops the pages
 * (`server/api/admin/cache/purge.post.ts`): a page render already in flight
 * read the old records, sees the epoch move between its start and its answer,
 * and answers `no-store`, so its page is not stored after the purge
 * (`server/plugins/builder-render-epoch.ts`). A render that starts after the
 * write reads the new records.
 *
 * The record reads are keyed on this epoch (`recordCacheKey`), so a render
 * that starts after the write never joins a read begun before it.
 *
 * It may be sent twice (`throughReconnect`): every call writes a value no
 * reader holds, and an epoch is only compared for equality, never counted.
 */
export async function moveBuilderEpoch(host: string): Promise<void> {
  await useStorage('cache').setItem(builderEpochKey(host), randomUUID())
}
