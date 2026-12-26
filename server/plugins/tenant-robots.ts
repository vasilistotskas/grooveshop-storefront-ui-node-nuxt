import { requestTenantResult } from '../utils/requestTenant'
import { requestTenantHost } from '../utils/tenantHost'
import { defineNitroPlugin } from 'nitropack/runtime'
import { setResponseStatus } from 'nuxt/server'

/** How long a crawler is asked to wait after a failed lookup: long enough for a Django outage to pass. */
const ROBOTS_RETRY_AFTER_SECONDS = 300

/**
 * Per-tenant robots.txt via @nuxtjs/robots' runtime Nitro hook.
 *
 * ``/robots.txt`` bypasses the tenant middleware (`tenantBypass.ts`): an
 * unknown host gets a file that keeps crawlers out, not a 404, which they
 * read as "everything may be crawled". So the tenant is resolved HERE (`requestTenantResult`: one lookup per request,
 * shared with every other caller), and the module's own handler keeps serving.
 *
 * - Resolved tenant on its primary domain: keep the platform bot
 *   policy (the 25-bot groups in nuxt.config.ts) and point the
 *   Sitemap line at the tenant's own origin, with a second one for its
 *   news sitemap while the store has it on. Cloudflare keeps the file for
 *   hours (the module's `Cache-Control`), so it carries the store's
 *   Cache-Tag: the purge that follows a store's switch reaches it.
 * - Alias domain / unknown host: full disallow, because staging and alias
 *   hosts must not be indexed as duplicate content.
 * - Failed lookup: 503, kept by no cache. Whether the host is a store is not
 *   known then, and a crawler that reads "stay out of everything" with a 200
 *   obeys it for up to a day: Googlebot got that for a store on 2026-12-19. On
 *   a 503 it pauses, keeps asking, and falls back to its last good copy.
 */
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('robots:robots-txt', async (ctx) => {
    const event = ctx.e
    const result = await requestTenantResult(event)

    if (result.type === 'error_5xx') {
      setResponseStatus(event, 503)
      event.res.headers.set('retry-after', String(ROBOTS_RETRY_AFTER_SECONDS))
      event.res.headers.set('cache-control', PRIVATE_CACHE_CONTROL)
      ctx.robotsTxt = ''
      return
    }

    if (result.type === 'not_found') {
      ctx.robotsTxt = 'User-agent: *\nDisallow: /\n'
      return
    }

    const primaryDomain = result.config.primaryDomain
    if (primaryDomain && primaryDomain !== requestTenantHost(event)) {
      // Alias domain — disallow so it can't be indexed as duplicate
      // content of the primary.
      ctx.robotsTxt = 'User-agent: *\nDisallow: /\n'
      return
    }

    // Rewrite the Sitemap line onto the tenant's own origin.
    const siteUrl = `https://${primaryDomain || requestTenantHost(event)}`
    const sitemaps = ['/sitemap.xml']
    if (storePreferenceOn(result.config, 'newsSitemap')) sitemaps.push(NEWS_SITEMAP_PATH)
    ctx.robotsTxt = ctx.robotsTxt.replace(
      /^Sitemap:.*$/m,
      sitemaps.map(path => `Sitemap: ${siteUrl}${path}`).join('\n'),
    )
    event.res.headers.set('cache-tag', edgeCacheTags(result.config.schemaName))
  })
})
