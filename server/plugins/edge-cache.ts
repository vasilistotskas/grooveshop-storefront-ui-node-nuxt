import { defineNitroPlugin } from 'nitropack/runtime'

/**
 * Keep a fallback render out of every cache (`shared/constants/degradedRender.ts`).
 *
 * Mark the pages Nitro served from its page cache as cacheable at the
 * Cloudflare edge, and tag them for purging; mark every other page
 * private, and every ``/api`` answer that states no caching of its own;
 * leave the news sitemap to Nitro's cache alone.
 * The rules and the reasons are in ``server/utils/edgeCache.ts``.
 *
 * The headers are set as the response ends, on the request's own
 * response object, because that is the one seam both answers pass
 * through: a 200 (h3 ends it with the body) and a 304 revalidation, which
 * h3's ``handleCacheHeaders`` ends itself — before any ``beforeResponse``
 * hook, carrying ``public, max-age=…, s-maxage=…``. Left alone, that 304
 * is what Cloudflare stores when it revalidates: browsers would then get
 * a five-minute ``max-age`` on HTML, and ``s-maxage`` would switch off
 * the edge's stale-while-revalidate. A response streamed before it ends
 * has already sent its headers; it is skipped and stays uncached.
 */
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:response', (response, { event }) => {
    vetoDegradedRender(event, response)
  })
  nitroApp.hooks.hook('request', (event) => {
    const res = event.node?.res
    if (!res || (event.method !== 'GET' && event.method !== 'HEAD')) return
    const end = res.end.bind(res) as (...args: unknown[]) => typeof res
    res.end = ((...args: unknown[]) => {
      if (!res.headersSent) {
        // The status the page-cache veto replaced: this request's own render's, or one it shared.
        const vetoed = res.getHeader(DEGRADED_STATUS_HEADER)
        if (vetoed !== undefined) {
          res.removeHeader(DEGRADED_STATUS_HEADER)
          if (res.statusCode === DEGRADED_RENDER_STATUS) res.statusCode = Number(vetoed)
        }
        if (vetoed !== undefined || event.context.degradedRender) {
          res.setHeader('cache-control', PRIVATE_CACHE_CONTROL)
        }
        else if (isBuilderCanvasResponse(event)) {
          res.setHeader('cache-control', PRIVATE_CACHE_CONTROL)
        }
        else if (isEdgeCacheableResponse(event)) {
          for (const [name, value] of Object.entries(edgeCacheHeaders(event.context.tenant!.schemaName))) {
            res.setHeader(name, value)
          }
        }
        else if (isNewsSitemapResponse(event)) {
          for (const [name, value] of Object.entries(ORIGIN_ONLY_CACHE_HEADERS)) {
            res.setHeader(name, value)
          }
        }
        else if (isPrivatePageResponse(event) || isPrivateApiResponse(event)) {
          res.setHeader('cache-control', PRIVATE_CACHE_CONTROL)
        }
      }
      return end(...args)
    }) as typeof res.end
  })
})
