import { setResponseStatus } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'

/**
 * How long a crawler is asked to wait before it fetches an incomplete
 * sitemap again: long enough for a Django outage to pass, short enough
 * that the store's pages are not out of the sitemap for long.
 */
export const SITEMAP_RETRY_AFTER_SECONDS = 300

/**
 * Mark a sitemap's response as one to keep nowhere: built from a read that
 * failed, which is a missing list of posts or products (`storeSitemapUrls`),
 * a gate that could not say which legal and brand pages the store has
 * (`server/plugins/sitemap-tenant-gate.ts`), or the articles of the news
 * sitemap (`server/routes/news-sitemap.xml.ts`); or larger than one file may
 * be (`server/plugins/sitemap-limits.ts`).
 *
 * Such a sitemap must reach no cache. The `/sitemap.xml` route rule keeps
 * a response fresh for `SITEMAP_SWR_TTL` (12 hours) while Redis keeps it
 * for `CACHE_STORAGE_TTL_SECONDS` (24 hours), and Nitro keeps only one
 * below 400, so the response answers 503 with a `Retry-After`: that rule
 * keeps the last good sitemap it holds and serves it stale while it
 * refreshes until the storage TTL, a release, or a purge removes it (the
 * news sitemap's rule serves nothing stale), the edge and the browser keep
 * nothing (`server/plugins/edge-cache.ts` marks an error `private,
 * no-store`), and a crawler comes back later rather than reading the
 * store's pages as gone.
 */
export function markSitemapIncomplete(event: RequestEvent): void {
  setResponseStatus(event, 503)
  event.res.headers.set('retry-after', String(SITEMAP_RETRY_AFTER_SECONDS))
}
