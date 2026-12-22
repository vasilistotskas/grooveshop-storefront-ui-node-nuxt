/**
 * The store's RSS feeds and where each is served: `/rss.xml` (blog posts
 * and, with the catalogue, products) and `/blog/rss.xml` (posts only), in
 * the default language; under `/<locale>` in each other language a store
 * serves. Read by `nuxt.config.ts` (the handlers and the route rule),
 * `server/handlers/rss-feed.ts` and the autodiscovery links
 * (`setupPageHeader`).
 */
export const RSS_FEED_PATHS = {
  store: '/rss.xml',
  blog: '/blog/rss.xml',
} as const

export type RssFeedKind = keyof typeof RSS_FEED_PATHS

/**
 * Where a store that publishes news serves its Google News sitemap
 * (`server/routes/news-sitemap.xml.ts`): one document for all its
 * languages. Read by `nuxt.config.ts` (the route rule) and
 * `server/plugins/tenant-robots.ts` (its line in `robots.txt`).
 */
export const NEWS_SITEMAP_PATH = '/news-sitemap.xml'

/** The longest a news sitemap is kept when no purge reaches it. */
export const NEWS_SITEMAP_CACHE_SECONDS = 5 * 60
