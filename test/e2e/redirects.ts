import type { IncomingMessage, ServerResponse } from 'node:http'
import { describe, expect, it } from 'vitest'
import { BROWSER_ACCEPT, requestWithHost, sendJson } from '../helpers/e2e'

/**
 * Does a store's redirect answer every kind of 404, and nothing else?
 *
 * Only a real server shows it: a page's 404 is rendered inside the renderer
 * and a cached route's inside Nitro's cache, neither reaching the error
 * handler, the cached routes drop the ad tags before they render, and a
 * file's address carries its route rule's year of caching. The unit spec of
 * `server/plugins/store-redirects.ts` wires those doors by hand.
 *
 * Registered by test/e2e/storefront.spec.ts, on the dev server every e2e
 * suite shares; the harness is test/helpers/e2e.ts.
 */

const HOST = 'redirects-a.localhost'
const OTHER_HOST = 'redirects-b.localhost'
// The page-render stub serves a host named `el-only*` Greek only.
const GREEK_ONLY_HOST = 'el-only-redirects.localhost'

/** A product and a post the upstream does not have. */
const MISSING_ID = 404404
/** A blog category and author Django fails to answer. */
const FAILING_ID = 503503

const MAPS: Record<string, Record<string, { to: string, permanent: boolean }>> = {
  [HOST]: {
    '/old-page': { to: '/new-page', permanent: true },
    '/προϊόντα/παλιό': { to: '/products', permanent: true },
    [`/products/${MISSING_ID}/gone`]: { to: '/products', permanent: true },
    [`/blog/post/${MISSING_ID}/gone`]: { to: '/blog', permanent: false },
    '/wp-content/uploads/2024/a.jpg': { to: '/img/logo.png', permanent: true },
    // A page the store has: never redirected.
    '/contact': { to: '/new-page', permanent: true },
    // Addresses whose pages cannot be read now: not gone, so not redirected.
    [`/blog/category/${FAILING_ID}/live`]: { to: '/elsewhere', permanent: true },
    [`/blog/author/${FAILING_ID}`]: { to: '/elsewhere', permanent: true },
    '/a?b': { to: '/encoded-question', permanent: true },
    '/a': { to: '/plain-a', permanent: true },
    '/old-notes.md': { to: '/new-page', permanent: true },
  },
  [OTHER_HOST]: { '/old-page': { to: '/their-page', permanent: false } },
  [GREEK_ONLY_HOST]: { '/old-page': { to: '/new-page', permanent: true } },
}

/** The redirects of every store, and the records that are gone. */
export function redirectsUpstream(req: IncomingMessage, res: ServerResponse, url: URL): boolean {
  const host = String(req.headers['x-forwarded-host'])
  if (url.pathname.endsWith('/redirects')) {
    sendJson(res, MAPS[host] ?? {})
    return true
  }
  if (host === HOST && url.pathname.includes(`/${FAILING_ID}`)) {
    sendJson(res, { detail: 'Service unavailable.' }, 503)
    return true
  }
  if (host === HOST && url.pathname.includes(`/${MISSING_ID}`)) {
    sendJson(res, { detail: 'Not found.' }, 404)
    return true
  }
  return false
}

const request = (path: string, host = HOST) => requestWithHost(path, host, BROWSER_ACCEPT)

export function describeRedirects(): void {
  describe('a store\'s redirects', () => {
    it.each([
      ['a page no route matches', '/old-page', '/new-page', 301],
      ['one asked with capitals and a closing slash', '/Old-Page/', '/new-page', 301],
      ['a Greek address', encodeURI('/Προϊόντα/παλιό/'), '/products', 301],
      ['a product page that is cached', `/products/${MISSING_ID}/gone`, '/products', 301],
      ['a blog post page that is cached', `/blog/post/${MISSING_ID}/gone`, '/blog', 302],
      ['a file', '/wp-content/uploads/2024/A.jpg', '/img/logo.png', 301],
      ['an English address', '/en/old-page', '/en/new-page', 301],
      ['an address with an encoded ?', '/a%3Fb', '/encoded-question', 301],
      ['an address the tenant middleware lets through', '/old-notes.md', '/new-page', 301],
    ])('sends %s on', async (_what, path, location, status) => {
      const response = await request(path)

      expect(response.statusCode, response.body.slice(0, 900)).toBe(status)
      expect(response.location).toBe(location)
      expect(response.headers['cache-control']).toBe('private, max-age=3600')
    })

    it.each([
      ['/old-page', '/new-page'],
      [`/products/${MISSING_ID}/gone`, '/products'],
    ])('keeps the ad tags of %s', async (path, to) => {
      const response = await request(`${path}?utm_source=ad&gclid=1`)

      expect(response.location).toBe(`${to}?utm_source=ad&gclid=1`)
    })

    it('sends each store to its own address', async () => {
      const [mine, theirs] = [await request('/old-page'), await request('/old-page', OTHER_HOST)]

      expect([mine.statusCode, mine.location]).toEqual([301, '/new-page'])
      expect([theirs.statusCode, theirs.location]).toEqual([302, '/their-page'])
    })

    it('leaves a language the store does not serve out of the target', async () => {
      const response = await request('/en/old-page', GREEK_ONLY_HOST)

      expect([response.statusCode, response.location]).toEqual([301, '/new-page'])
    })

    it.each([
      `/blog/category/${FAILING_ID}/live`,
      `/blog/author/${FAILING_ID}`,
    ])('never redirects %s while Django fails to answer it', async (path) => {
      const response = await request(path)

      expect(response.statusCode).toBe(503)
      expect(response.location).toBeUndefined()
    })

    it('never redirects a page the store has', async () => {
      const response = await request('/contact')

      expect(response.statusCode).toBe(200)
      expect(response.location).toBeUndefined()
    })

    it('leaves an address no redirect names not found', async () => {
      const response = await request('/no-such-page/at-all')

      expect(response.statusCode).toBe(404)
      expect(response.location).toBeUndefined()
    })
  })
}
