import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import handler from '~~/server/routes/news-sitemap.xml'
import { NEWS_SITEMAP_MAX_ENTRIES } from '~~/server/utils/newsSitemap'
import { SITEMAP_RETRY_AFTER_SECONDS } from '~~/server/utils/sitemapIncomplete'
import type { BlogPostDetail } from '~~/shared/openapi/types.gen'
import { makeBlogPost, makeBlogPostDetail } from '~~/test/fixtures/blog'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import type { BackendRequest } from '~~/test/helpers/nitro'
import { backend, callRoute, jsonResponse, log } from '~~/test/helpers/nitro'

/**
 * GET /news-sitemap.xml: the articles a store published in the last two
 * days, in Google's news sitemap format, for a store that switched it on.
 * How long the document is kept is the route rule's
 * (`test/e2e/newsSitemap.ts`).
 */

const API = 'http://backend.test/api/v1'
const HOST = 'news.test'
const NOW = new Date('2026-12-22T12:00:00Z')

const hoursAgo = (hours: number): string => new Date(NOW.getTime() - hours * 60 * 60 * 1000).toISOString()

/** A post in Greek, published `hours` ago (a negative number: scheduled). */
const article = (id: number, hours = 1, overrides: Partial<BlogPostDetail> = {}) =>
  makeBlogPostDetail({ id, publishedAt: hoursAgo(hours), ...overrides })

/** Django's public blog API over `posts`: the list filters, orders and pages as asked, and carries no body. */
function serve(posts: BlogPostDetail[]) {
  backend.reply(({ path, query }: BackendRequest) => {
    const detail = posts.find(post => path === `${API}/blog/post/${post.id}`)
    if (detail) return detail
    if (path !== `${API}/blog/post`) return jsonResponse({ detail: 'Not found.' }, 404)

    const time = (post: BlogPostDetail) => new Date(post.publishedAt!).getTime()
    const listed = posts
      .filter(post => !query.publishedAfter || time(post) >= new Date(query.publishedAfter).getTime())
      .filter(post => query.currentlyPublished !== 'true' || time(post) <= NOW.getTime())
      .sort((a, b) => query.ordering === '-publishedAt' ? time(b) - time(a) : a.id - b.id)
    const size = Number(query.pageSize ?? 12)
    const page = Number(query.page ?? 1)
    return {
      count: listed.length,
      links: { next: page * size < listed.length ? `https://${HOST}/api/v1/blog/post?page=${page + 1}` : null, previous: null },
      results: listed.slice((page - 1) * size, page * size).map(({ id, slug, publishedAt }) => makeBlogPost({ id, slug, publishedAt })),
    }
  })
}

function request(tenant: Record<string, unknown> = {}, headers?: Record<string, string>) {
  const config = validTenantConfig(HOST, { storeName: 'Τα Νέα μας', ...tenant })
  return callRoute(handler, {
    url: '/news-sitemap.xml',
    host: HOST,
    headers,
    context: { tenant: { ...config, preferences: { ...config.preferences, newsSitemap: true, ...tenant.preferences as object } } },
  })
}

const all = (xml: string, tag: string) => [...xml.matchAll(new RegExp(`<${tag}>(.*?)</${tag}>`, 'g'))].map(match => match[1])

describe('GET /news-sitemap.xml', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('writes an article as Google documents it, with the store\'s name and Django\'s own publish time', async () => {
    serve([article(3, 1, { slug: 'nea-syllogi', publishedAt: '2026-12-22T13:30:00+02:00' })])

    const response = await request()

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('application/xml; charset=UTF-8')
    expect(response.body).toBe(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
  <url>
    <loc>https://news.test/blog/post/3/nea-syllogi</loc>
    <news:news>
      <news:publication>
        <news:name>Τα Νέα μας</news:name>
        <news:language>el</news:language>
      </news:publication>
      <news:publication_date>2026-12-22T13:30:00+02:00</news:publication_date>
      <news:title>Άρθρο 3</news:title>
    </news:news>
  </url>
</urlset>
`)
  })

  it('lists what was published in the last two days and is live, newest first', async () => {
    serve([article(1, 47), article(2, 49), article(3, -1), article(4, 2)])

    const { body } = await request()

    expect(all(body, 'news:title')).toEqual(['Άρθρο 4', 'Άρθρο 1'])
  })

  it('is an empty urlset when nothing is recent', async () => {
    serve([article(1, 72)])

    const response = await request()

    expect(response.status).toBe(200)
    expect(response.body).toBe(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
</urlset>
`)
  })

  describe('languages', () => {
    const both = { el: { title: 'Νέα', body: '<p>Κείμενο</p>' }, en: { title: 'News', body: '<p>Text</p>' } }
    const entries = (xml: string) => all(xml, 'loc').map((loc, i) => [loc, all(xml, 'news:language')[i], all(xml, 'news:title')[i]])

    it('has one entry per language the store serves and the article is written in', async () => {
      serve([article(1, 1, { translations: both }), article(2, 2)])

      const { body } = await request({ availableLocales: ['el', 'en'] })

      expect(entries(body)).toEqual([
        ['https://news.test/blog/post/1/post-1', 'el', 'Νέα'],
        ['https://news.test/en/blog/post/1/post-1', 'en', 'News'],
        ['https://news.test/blog/post/2/post-2', 'el', 'Άρθρο 2'],
      ])
    })

    it('leaves out a language the store does not serve', async () => {
      serve([article(1, 1, { translations: both })])

      const { body } = await request({ availableLocales: ['el'] })

      expect(entries(body)).toEqual([['https://news.test/blog/post/1/post-1', 'el', 'Νέα']])
    })

    // Its page renders the Greek article and names the Greek address canonical.
    it.each([
      ['no body', { title: 'News', body: '<p>&nbsp;</p>' }],
      ['no title', { title: '', body: '<p>Text</p>' }],
    ])('leaves out a translation with %s', async (_label, en) => {
      serve([article(1, 1, { translations: { ...both, en } })])

      const { body } = await request({ availableLocales: ['el', 'en'] })

      expect(entries(body)).toEqual([['https://news.test/blog/post/1/post-1', 'el', 'Νέα']])
    })
  })

  it('escapes the names and titles it writes, and drops what XML cannot hold', async () => {
    serve([article(1, 1, { translations: { el: { title: 'A & B\x0B <"new">', body: '<p>Κείμενο</p>' } } })])

    const { body } = await request({ storeName: 'Fish & Co' })

    expect(all(body, 'news:title')).toEqual(['A &amp; B &lt;&quot;new&quot;&gt;'])
    expect(all(body, 'news:name')).toEqual(['Fish &amp; Co'])
  })

  it('reads every page of the list', async () => {
    serve(Array.from({ length: 101 }, (_, i) => article(i + 1)))

    const { body } = await request()

    expect(all(body, 'loc')).toHaveLength(101)
  })

  it('stops at the most entries Google accepts, and at the reads they need', async () => {
    const translations = { el: { title: 'Νέα', body: '<p>Κείμενο</p>' }, en: { title: 'News', body: '<p>Text</p>' } }
    // One in Greek alone, so the most is reached in the middle of a page.
    serve(Array.from({ length: 700 }, (_, i) => i === 0 ? article(1) : article(i + 1, 1, { translations })))

    const { body } = await request({ availableLocales: ['el', 'en'] })

    expect(all(body, 'loc')).toHaveLength(NEWS_SITEMAP_MAX_ENTRIES)
    expect(backend.requests.filter(({ path }) => path === `${API}/blog/post`).map(({ query }) => query.page)).toEqual(['1', '2', '3', '4', '5', '6'])
  })

  it('is written for the store of the Host, at its primary domain', async () => {
    serve([article(1)])

    const { body } = await request({ primaryDomain: 'www.news.test' }, { 'x-forwarded-host': 'evil.example' })

    expect(all(body, 'loc')).toEqual(['https://www.news.test/blog/post/1/post-1'])
    expect(backend.requests.map(({ headers }) => headers.get('x-forwarded-host'))).toEqual([HOST, HOST])
  })

  it('is kept by no cache but the route rule\'s: never at the edge', async () => {
    serve([article(1)])

    expect((await request()).headers.get('cloudflare-cdn-cache-control')).toBe('no-store')
  })

  it('is a 404 that asks Django for nothing while the store has it off', async () => {
    serve([article(1)])

    const response = await request({ preferences: { newsSitemap: false } })

    expect(response.status).toBe(404)
    expect(backend.requests).toEqual([])
  })

  it.each([
    ['the list', `${API}/blog/post`, jsonResponse({ detail: 'down' }, 503)],
    ['an article', `${API}/blog/post/1`, jsonResponse({ detail: 'down' }, 503)],
    ['the list, whose answer is not a list', `${API}/blog/post`, jsonResponse({})],
  ])('answers 503 with a Retry-After, never a shorter list, when a read of %s fails', async (_label, failing, reply) => {
    backend.reply(({ path }: BackendRequest) => {
      if (path === failing) return reply
      return path === `${API}/blog/post` ? { count: 1, results: [makeBlogPost({ id: 1 })] } : article(1)
    })

    const response = await request()

    expect(response.status).toBe(503)
    expect(response.headers.get('retry-after')).toBe(String(SITEMAP_RETRY_AFTER_SECONDS))
    expect(response.body).toBe('Service Unavailable')
    expect(log.error).toHaveBeenCalledWith({ action: 'news-sitemap:build', error: expect.any(Error) })
  })
})
