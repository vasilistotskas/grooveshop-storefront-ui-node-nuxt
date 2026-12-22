import type { IncomingMessage, ServerResponse } from 'node:http'
import { describe, expect, it } from 'vitest'
import { makeBlogPost, makeBlogPostDetail } from '../fixtures/blog'
import { validTenantConfig } from '../fixtures/tenantConfig'
import { requestWithHost, sendJson } from '../helpers/e2e'
import type { HostResponse } from '../helpers/e2e'

/**
 * Is the news sitemap served, kept and withheld as its route rule says?
 *
 * The unit spec calls the handler alone. Only a real server shows that
 * the `/news-sitemap.xml` rule wraps it (one document for every reader,
 * until it expires) and that a 503 or a 404 leaves through that cache
 * without being kept. Its line in `robots.txt` is the unit spec's of
 * `server/plugins/tenant-robots.ts`: a dev server is not indexable, so its
 * `robots.txt` names no sitemap at all; the purge tag it carries is here.
 *
 * Registered by test/e2e/storefront.spec.ts; the harness is
 * test/helpers/e2e.ts.
 */

const ON = 'news-on.localhost'
const OFF = 'news-off.localhost'

const PUBLISHED_AT = new Date(Date.now() - 60 * 60 * 1000).toISOString()

/** Whether ON's blog fails, as during a Django outage. */
let blogDown = true
/** How many times ON's list of posts was read. */
let listReads = 0

/** The upstream of both hosts: one recent post, and the setting on for ON alone. */
export function newsSitemapUpstream(req: IncomingMessage, res: ServerResponse, url: URL): boolean {
  const domain = url.searchParams.get('domain')
  if (url.pathname.endsWith('/tenant/resolve') && (domain === ON || domain === OFF)) {
    const config = validTenantConfig(domain, { storeName: 'Τα Νέα μας' })
    sendJson(res, { ...config, preferences: { ...config.preferences, newsSitemap: domain === ON } })
    return true
  }
  if (req.headers['x-forwarded-host'] !== ON) return false
  if (url.pathname.endsWith('/blog/post')) {
    listReads++
    if (blogDown) sendJson(res, { detail: 'upstream down' }, 503)
    else sendJson(res, { count: 1, results: [makeBlogPost({ id: 5, publishedAt: PUBLISHED_AT })] })
    return true
  }
  if (url.pathname.endsWith('/blog/post/5')) {
    sendJson(res, makeBlogPostDetail({ id: 5, publishedAt: PUBLISHED_AT }))
    return true
  }
  return false
}

/** Nitro keeps the document; Cloudflare never does, and a reader asks again before it reuses a copy. */
const ORIGIN_ONLY = { browser: 'no-cache', cloudflare: 'no-store' }

const cachingOf = ({ headers }: HostResponse) => ({
  browser: headers['cache-control'],
  cloudflare: headers['cloudflare-cdn-cache-control'],
})

export function describeNewsSitemap(): void {
  describe('the news sitemap', () => {
    it('answers 503, cached nowhere, during an outage; then one kept document for every reader', async () => {
      blogDown = true
      const during = await requestWithHost('/news-sitemap.xml', ON)

      expect(during.statusCode).toBe(503)
      expect(during.headers['retry-after']).toBe('300')
      expect(during.headers['cache-control']).toBe('private, no-store')

      blogDown = false
      listReads = 0
      const after = await requestWithHost('/news-sitemap.xml', ON)

      expect(after.statusCode).toBe(200)
      expect(after.headers['content-type']).toBe('application/xml; charset=UTF-8')
      expect(cachingOf(after)).toEqual(ORIGIN_ONLY)
      expect(after.body).toContain(`<loc>https://${ON}/blog/post/5/post-5</loc>`)
      expect(after.body).toContain('<news:name>Τα Νέα μας</news:name>')

      const again = await requestWithHost('/news-sitemap.xml', ON)

      expect(again.body).toBe(after.body)
      expect(cachingOf(again)).toEqual(ORIGIN_ONLY)

      const revalidated = await requestWithHost('/news-sitemap.xml', ON, { 'If-None-Match': String(after.headers.etag) })

      expect(revalidated.statusCode).toBe(304)
      expect(cachingOf(revalidated)).toEqual(ORIGIN_ONLY)
      expect(listReads).toBe(1)
    })

    it('answers a HEAD as it does a GET', async () => {
      blogDown = false
      const head = await requestWithHost('/news-sitemap.xml', ON, {}, { method: 'HEAD' })

      expect(head.statusCode).toBe(200)
      expect(head.headers['content-type']).toBe('application/xml; charset=UTF-8')
    })

    it('lets a store\'s purge reach its robots.txt', async () => {
      expect((await requestWithHost('/robots.txt', ON)).headers['cache-tag']).toBe('storefront-html,storefront-html-test')
    })

    it('is a 404 no cache keeps for a store that has it off', async () => {
      const off = await requestWithHost('/news-sitemap.xml', OFF)

      expect(off.statusCode).toBe(404)
      expect(off.headers['cache-control']).toBe('private, no-store')
    })
  })
}
