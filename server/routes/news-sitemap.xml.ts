import { createError, defineEventHandler } from 'nuxt/server'

/**
 * `/news-sitemap.xml` (`NEWS_SITEMAP_PATH`): the store's Google News
 * sitemap, while its `newsSitemap` preference is on (off without a blog,
 * as Django answers it), else a 404 with no work done.
 *
 * The route rule in `nuxt.config.ts` keeps the document for
 * `NEWS_SITEMAP_CACHE_SECONDS`, and Django's `sitemap_seo` surface purges
 * it when a post is published, changed or taken down. A read that fails
 * answers 503, which no cache keeps (`markSitemapIncomplete`).
 *
 * No method in the file name: h3 gives a HEAD on a `.get.ts` route to the
 * page renderer.
 */
export default defineEventHandler(async (event) => {
  const tenant = event.context.tenant
  if (!tenant || !storePreferenceOn(tenant, 'newsSitemap')) {
    throw createError({ status: 404, statusText: 'Not Found' })
  }

  // The edge would keep the document on top of the route rule's time, and
  // an article leaves the list by growing old, which no purge announces.
  event.res.headers.set('cloudflare-cdn-cache-control', 'no-store')
  try {
    const xml = await newsSitemapXml(event, tenant)
    event.res.headers.set('content-type', 'application/xml; charset=UTF-8')
    return xml
  }
  catch (error) {
    log.error({ action: 'news-sitemap:build', error })
    markSitemapIncomplete(event)
    event.res.headers.set('content-type', 'text/plain; charset=UTF-8')
    return 'Service Unavailable'
  }
})
