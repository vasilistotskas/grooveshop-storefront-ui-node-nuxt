/**
 * Cloudflare edge caching of storefront pages.
 *
 * Only a response Nitro itself served from its page cache (an SWR route
 * rule or a custom page, see ``shared/constants/prerender.ts``) may be
 * cached at the edge:
 * those renders are anonymous by construction, carry no per-request CSP
 * nonce, and are already replayed to every visitor, signed in or not, so
 * the edge needs no cookie rule. Every other page says ``private`` — the
 * Cloudflare Cache Rule makes storefront pages *eligible* and uses the
 * origin's headers, so such a response is never stored.
 *
 * The edge directive travels in ``Cloudflare-CDN-Cache-Control``, which
 * Cloudflare consumes and strips, so browsers get their own
 * ``Cache-Control``. It is not ``s-maxage``: that implies
 * ``proxy-revalidate`` and switches off Cloudflare's asynchronous
 * stale-while-revalidate. Browsers get ``no-cache``: they revalidate
 * against the edge (a 304 from cache), so a deploy never leaves a
 * browser holding HTML whose ``/_nuxt`` chunks no longer exist.
 *
 * ``Cache-Tag`` is the purge handle, and its names are a contract with
 * Django (``src/core/cache/edge.py``): one tag for every storefront page (the
 * post-deploy purge) and one per tenant (a merchant's own edit).
 */
// Nitro response-hook code (server/plugins/edge-cache.ts): it reads the
// h3 event Nitro 2 hands its hooks, so it uses h3's own helpers.
import { getResponseHeader, getResponseStatus } from 'h3'
import type { H3Event } from 'h3'

export const EDGE_CACHE_TAG = 'storefront-html'

/** Fresh at the edge for a minute; served stale for up to a day while it refreshes. */
export const EDGE_CACHE_CONTROL = 'max-age=60, stale-while-revalidate=86400'

export function edgeCacheTenantTag(schemaName: string): string {
  return `${EDGE_CACHE_TAG}-${schemaName}`
}

/** The `Cache-Tag` of a store's response: both tags Django purges by. */
export function edgeCacheTags(schemaName: string): string {
  return `${EDGE_CACHE_TAG},${edgeCacheTenantTag(schemaName)}`
}

/**
 * The headers that let Cloudflare keep a store's response and Django purge
 * it: the edge directive, ``no-cache`` for browsers (they revalidate
 * against the edge), and both purge tags. Pages Nitro served from its page
 * cache get them from ``server/plugins/edge-cache.ts``; a route whose
 * answer is the same for every visitor (the RSS feeds) sets them itself.
 */
export function edgeCacheHeaders(schemaName: string): Record<string, string> {
  return {
    'cache-control': 'no-cache',
    'cloudflare-cdn-cache-control': EDGE_CACHE_CONTROL,
    'cache-tag': edgeCacheTags(schemaName),
  }
}

/**
 * Keep a fallback render (`event.context.degradedRender`,
 * `shared/constants/degradedRender.ts`) out of Nitro's page cache: a
 * successful one the cache runs (Nitro gives its event `context.cache`)
 * answers `DEGRADED_RENDER_STATUS`, with its own status in
 * `DEGRADED_STATUS_HEADER`. Called on the render's finished answer
 * (`render:response`): an error page's status is final only then, and it is
 * never replaced.
 */
export function vetoDegradedRender(event: H3Event, response: { statusCode?: number, headers?: Record<string, string> }): void {
  if (!event.context.degradedRender || !event.context.cache) return
  const status = response.statusCode ?? getResponseStatus(event)
  if (status >= 400) return
  response.headers = { ...response.headers, [DEGRADED_STATUS_HEADER]: String(status) }
  response.statusCode = DEGRADED_RENDER_STATUS
}

/**
 * Every other page response: a page rendered with the visitor's session
 * (account, cart, checkout), and an error on any route; and every ``/api``
 * answer that states no caching of its own (``isPrivateApiResponse``).
 * ``private`` keeps it out of every shared cache, Cloudflare included,
 * and ``no-store`` keeps it off the browser's disk.
 *
 * It also replaces the header Nitro puts on an error from a cached route.
 * Nitro never keeps a status of 400 or more itself, but it still stamps
 * ``s-maxage`` on the response, and Cloudflare kept that 404 at the edge
 * for ten minutes with no ``Cache-Tag``, so no purge could reach it.
 */
export const PRIVATE_CACHE_CONTROL = 'private, no-store'

/**
 * The headers of an answer only Nitro may keep: Cloudflare stores nothing,
 * and a browser or a crawler asks again before it reuses its copy.
 */
export const ORIGIN_ONLY_CACHE_HEADERS = {
  'cache-control': 'no-cache',
  'cloudflare-cdn-cache-control': 'no-store',
} as const

const EDGE_CACHEABLE_TYPES = ['text/html', 'application/json']

const PAYLOAD_SUFFIX = /\/_payload\.json$/

function requestPath(event: H3Event): string {
  return event.path.split('?')[0] ?? ''
}

/**
 * Whether this answers a request for a page as the editor's preview
 * (`BUILDER_CANVAS_QUERY`, and every request for a private page's preview,
 * `PRIVATE_PAGES`, its payload included): always `PRIVATE_CACHE_CONTROL`, whatever the
 * status, signed in or not. Only a staff member's request may be framed
 * (`builderFraming`); a copy stored at the edge from anyone's request
 * would answer the next one with the wrong framing, or a 304 revalidated
 * against it.
 */
export function isBuilderCanvasResponse(event: H3Event): boolean {
  return hasBuilderCanvasMarker(event.path) || privatePreviewOf(requestPath(event).replace(PAYLOAD_SUFFIX, '')) !== undefined
}

/**
 * Whether this response may be stored at the edge. The ``s-maxage``
 * test is how Nitro marks a response its SWR page cache produced — on a
 * render and on a replay alike (``nitropack`` ``runtime/internal/cache``).
 */
export function isEdgeCacheableResponse(event: H3Event): boolean {
  const method = event.method
  if (method !== 'GET' && method !== 'HEAD') return false
  const status = getResponseStatus(event)
  if (status !== 200 && status !== 304) return false
  if (!event.context.tenant) return false
  // A cookie is one visitor's (a session ended on this page, a cart id): an
  // edge rule that ignores origin headers would store it with the page, or
  // strip it from the page it stores.
  if (getResponseHeader(event, 'set-cookie') !== undefined) return false
  if (!/(?:^|[\s,])s-maxage=\d+/.test(String(getResponseHeader(event, 'cache-control') ?? ''))) return false
  if (!isCachedSsrRoute(requestPath(event).replace(PAYLOAD_SUFFIX, '') || '/')) return false
  if (status === 304) return true
  const type = String(getResponseHeader(event, 'content-type') ?? '')
  return EDGE_CACHEABLE_TYPES.some(allowed => type.startsWith(allowed))
}

/**
 * Whether this is the news sitemap, built, replayed or revalidated: it gets
 * `ORIGIN_ONLY_CACHE_HEADERS`. Its route rule's five minutes are the whole
 * time it may be kept: a post leaves it by growing old, which no purge
 * announces, and no purge reaches a reader's copy. Nitro stamps
 * `max-age` on it, which would let a reader keep a copy that long again,
 * and the handler cannot say `no-cache` itself: Nitro would not store it.
 */
export function isNewsSitemapResponse(event: H3Event): boolean {
  const status = getResponseStatus(event)
  return requestPath(event) === NEWS_SITEMAP_PATH && (status === 200 || status === 304)
}

/**
 * Whether this response gets ``PRIVATE_CACHE_CONTROL`` after
 * ``isEdgeCacheableResponse`` refused it: a page (an HTML document or the
 * payload a client-side navigation fetches), and an error on any route.
 * Nitro's error handler stamps every 404 ``no-cache`` over whatever the
 * route set, JSON included (``nitropack`` ``runtime/internal/error/prod``),
 * which a shared cache may store; a feed's 404 went out that way.
 * Redirects and revalidations keep their own headers.
 */
export function isPrivatePageResponse(event: H3Event): boolean {
  const method = event.method
  if (method !== 'GET' && method !== 'HEAD') return false
  const status = getResponseStatus(event)
  if (status >= 300 && status < 400) return false
  if (status >= 400) return true
  if (PAYLOAD_SUFFIX.test(requestPath(event))) return true
  return String(getResponseHeader(event, 'content-type') ?? '').startsWith('text/html')
}

/**
 * Whether this is an answer from the storefront's own ``/api`` that gets
 * ``PRIVATE_CACHE_CONTROL``: every error, whatever header Nitro stamped
 * on it, and every success that states no caching of its own. A route
 * that does (an icon, the sitemap source, a cached route's ``s-maxage``)
 * keeps its header; redirects keep theirs.
 *
 * Without a ``Cache-Control`` a browser may keep a 404 or a 410 and
 * replay it without asking (RFC 9111, heuristic freshness). On 2026-10-27
 * an iPhone replayed the 410 of a session that had expired two days
 * earlier on every sign-in, which signed the shopper out each time.
 */
export function isPrivateApiResponse(event: H3Event): boolean {
  const method = event.method
  if (method !== 'GET' && method !== 'HEAD') return false
  const path = requestPath(event)
  if (path !== '/api' && !path.startsWith('/api/')) return false
  const status = getResponseStatus(event)
  if (status >= 300 && status < 400) return false
  return status >= 400 || getResponseHeader(event, 'cache-control') === undefined
}
