import type { IncomingMessage, ServerResponse } from 'node:http'
import { describe, expect, it } from 'vitest'
import { makeBlogPost, makeBlogPostDetail } from '../fixtures/blog'
import { requestWithHost, sendJson } from '../helpers/e2e'

/**
 * Does a sitemap built while Django fails stay out of every cache?
 *
 * The store's URLs are read inside the `/sitemap.xml` request
 * (`server/plugins/sitemap-store-urls.ts`), and a read that fails marks
 * the response 503 (`markSitemapIncomplete`). Only a real server shows
 * that the status survives @nuxtjs/sitemap and the `/sitemap.xml` route
 * rule, and that the next request after Django recovers builds the full
 * sitemap rather than replaying the incomplete one: the unit tests drive
 * the hook alone.
 *
 * Registered by test/e2e/storefront.spec.ts, on the dev server every e2e
 * suite shares; the harness is test/helpers/e2e.ts.
 */

const HOST = 'sitemap-outage.localhost'
/** A store whose own lookup fails, as while a new pod starts during an outage. */
const UNKNOWN_HOST = 'robots-outage.localhost'
const BOTH = { el: { title: 'Μετά τη διακοπή', subtitle: '' }, en: { title: 'After the outage', subtitle: '' } }
const POST = makeBlogPost({ id: 41, slug: 'after-the-outage', updatedAt: '2026-11-01T08:00:00Z', translations: BOTH })
/** Titled in English too, without a text in it. */
const GREEK_POST = makeBlogPost({ id: 42, slug: 'in-greek', updatedAt: '2026-11-01T08:00:00Z', translations: BOTH })
const written = (body: string) => ({ el: { ...BOTH.el, body: '<p>Κείμενο</p>' }, en: { ...BOTH.en, body } })

/** Whether HOST's blog post list fails, as during a Django outage. */
let postsDown = true

/** HOST's upstream: the blog post list, failing while `postsDown`; everything else falls through to the page-render stub. */
export function sitemapOutageUpstream(req: IncomingMessage, res: ServerResponse, url: URL): boolean {
  if (url.pathname.endsWith('/tenant/resolve') && url.searchParams.get('domain') === UNKNOWN_HOST) {
    sendJson(res, { detail: 'upstream down' }, 503)
    return true
  }
  if (req.headers['x-forwarded-host'] !== HOST) return false
  if (url.pathname.endsWith('/blog/post')) {
    if (postsDown) sendJson(res, { detail: 'upstream down' }, 503)
    else sendJson(res, { count: 2, links: { next: null, previous: null }, results: [POST, GREEK_POST] })
    return true
  }
  for (const [{ id, slug, updatedAt }, body] of [[POST, '<p>Text</p>'], [GREEK_POST, '']] as const) {
    if (!url.pathname.endsWith(`/blog/post/${id}`)) continue
    sendJson(res, makeBlogPostDetail({ id, slug, updatedAt, translations: written(body) }))
    return true
  }
  return false
}

export function describeSitemapOutage(): void {
  describe('the sitemap during a Django outage', () => {
    it('answers 503 with a Retry-After, cached nowhere, while a read fails; then the full sitemap once Django is back', async () => {
      postsDown = true
      const during = await requestWithHost('/sitemap.xml', HOST)

      expect(during.statusCode).toBe(503)
      expect(during.headers['retry-after']).toBe('300')
      expect(during.headers['cache-control']).toBe('private, no-store')
      expect(during.body).not.toContain(POST.slug)

      postsDown = false
      const after = await requestWithHost('/sitemap.xml', HOST)

      expect(after.statusCode).toBe(200)
      expect(after.body).toContain(`/blog/post/${POST.id}/${POST.slug}`)
    })

    it('lists a post in each language it is written in, with the alternates of the static pages', async () => {
      const { body } = await requestWithHost('/sitemap.xml', HOST)
      const entries = [...body.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, entry]) => ({
        path: new URL(entry!.match(/<loc>(.*?)<\/loc>/)![1]!).pathname,
        alternates: [...entry!.matchAll(/hreflang="(.*?)" href="(.*?)"/g)].map(([, language, href]) => [language, new URL(href!).pathname]),
      }))
      const of = (paths: string[]) => entries.filter(({ path }) => paths.some(known => path === known || path === `/en${known}`))
      const both = (path: string) => [path, `/en${path}`].map(address => ({ path: address, alternates: [['el-GR', path], ['en-US', `/en${path}`], ['x-default', path]] }))
      const post = `/blog/post/${POST.id}/${POST.slug}`
      const greek = `/blog/post/${GREEK_POST.id}/${GREEK_POST.slug}`

      expect(of(['/contact'])).toEqual(both('/contact'))
      expect(of([post])).toEqual(both(post))
      expect(of([greek])).toEqual([{ path: greek, alternates: [] }])
    })

    it('never tells a crawler to stay out of a store it could not look up: robots.txt answers 503, cached nowhere', async () => {
      const { statusCode, headers, body } = await requestWithHost('/robots.txt', UNKNOWN_HOST)

      expect({ statusCode, body }).toEqual({ statusCode: 503, body: '' })
      expect(headers['retry-after']).toBe('300')
      expect(headers['cache-control']).toBe('private, no-store')
    })
  })
}
