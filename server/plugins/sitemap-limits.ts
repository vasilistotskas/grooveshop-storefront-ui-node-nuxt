import { defineNitroPlugin } from 'nitropack/runtime'

/**
 * Tells of a store's sitemap before it is too large for one file, and never
 * serves one that is. @nuxtjs/sitemap checks this in development and at
 * prerender alone (`warnOnSitemapLimits`), and no store's sitemap is built
 * there. `sitemap:output` runs inside the `/sitemap.xml` request with the
 * finished file, after every hook that adds or drops an address.
 *
 * Near a limit is a warning and not an error: the file is a good one, and an
 * error logged at every build of it would refuse each deploy meanwhile (the
 * promote script takes any for a failed release), the one that splits it too.
 * The warning reaches us through an alert of its own, `GrooveShopSitemapNearLimit`
 * (grooveshop-infrastructure, `docs/sitemap-size.md`: what a larger store needs).
 *
 * Past a limit no search engine takes the file, so it is answered as an
 * incomplete one (`markSitemapIncomplete`). The last good one then lasts only
 * until the storage TTL (`CACHE_STORAGE_TTL_SECONDS`, 24 hours), the next
 * release, or a content change removes it; after that every request builds the
 * whole file for a 503. The split has to be there before the limit.
 */
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('sitemap:output', ({ event, sitemap }) => {
    const { fit, addresses, bytes } = sitemapSize(sitemap)
    if (fit === 'fits') return
    const size = { host: requestTenantHost(event), addresses, maxAddresses: SITEMAP_MAX_ADDRESSES, bytes, maxBytes: SITEMAP_MAX_BYTES }
    if (fit === 'near-limit') {
      log.warn({ tag: 'sitemap-near-limit', message: 'A store\'s sitemap is close to the most one file may hold', ...size })
      return
    }
    log.error({ tag: 'sitemap-too-large', message: 'A store\'s sitemap is larger than one file may be, and is not served', ...size })
    markSitemapIncomplete(event)
  })
})
