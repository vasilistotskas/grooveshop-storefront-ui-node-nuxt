/**
 * Only the anonymous pages Nitro replays from its page cache may be stored
 * at the Cloudflare edge; everything else must leave with no edge
 * directive, so Cloudflare never caches it. The rules are the real
 * `server/utils/edgeCache.ts`, on a real node response.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import plugin from '~~/server/plugins/edge-cache'
import { DEGRADED_RENDER_STATUS, DEGRADED_STATUS_HEADER } from '~~/shared/constants/degradedRender'
import { createTestEvent, runNitroPlugin } from '~~/test/helpers/nitro'
import type { TestNitroApp } from '~~/test/helpers/nitro'

const NITRO_SWR = 's-maxage=300, stale-while-revalidate'

let nitroApp: TestNitroApp
/** The status of the response `respond` ended last. */
let lastStatus: number
/** The status the render answered with to Nitro's page cache, for a rendered response. */
let vetoStatus: number
/** The status header `render:response` added to the last rendered response, if any. */
let addedVetoHeader: string | undefined
/** The status header of a fallback render, if the response `respond` ended last still carried it. */
let leftVetoHeader: unknown

interface Respond {
  method?: string
  tenant?: object | null
  status?: number
  headers?: Record<string, string | undefined>
  headersSent?: boolean
  degradedRender?: boolean
  /** The page renderer's answer, when this response is a render: its `render:response` runs first. */
  rendered?: boolean
  /** Whether Nitro's page cache runs that render (`event.context.cache`). */
  cached?: boolean
}

/** Run the request hook, set the response as the handler would, then end it the way h3 does. */
async function respond(url: string, options: Respond = {}) {
  const event = createTestEvent({
    url,
    method: options.method,
    context: {
      tenant: options.tenant === undefined ? { schemaName: 'demo' } : options.tenant,
      degradedRender: options.degradedRender,
      ...(options.cached && { cache: {} }),
    },
  })
  await nitroApp.hooks.callHook('request', event)
  const res = event.node.res
  res.statusCode = options.status ?? 200
  if (options.rendered) {
    const response: { statusCode: number, headers?: Record<string, string> } = { statusCode: res.statusCode }
    await nitroApp.hooks.callHook('render:response', response, { event })
    res.statusCode = response.statusCode
    vetoStatus = response.statusCode
    addedVetoHeader = response.headers?.[DEGRADED_STATUS_HEADER]
    for (const [name, value] of Object.entries(response.headers ?? {})) res.setHeader(name, value)
  }
  const headers = options.headers ?? { 'cache-control': NITRO_SWR, 'content-type': 'text/html;charset=utf-8' }
  for (const [name, value] of Object.entries(headers)) {
    if (value !== undefined) res.setHeader(name, value)
  }
  if (options.headersSent) res.writeHead(res.statusCode)
  res.end('<html>')
  lastStatus = res.statusCode
  leftVetoHeader = res.getHeader(DEGRADED_STATUS_HEADER)
  return {
    'cache-control': res.getHeader('cache-control'),
    'cloudflare-cdn-cache-control': res.getHeader('cloudflare-cdn-cache-control'),
    'cache-tag': res.getHeader('cache-tag'),
  }
}

describe('server/plugins/edge-cache', () => {
  beforeEach(async () => {
    nitroApp = await runNitroPlugin(plugin)
  })

  it('marks a cached page for the edge, tags it, and tells browsers to revalidate', async () => {
    expect(await respond('/products/12/phone')).toEqual({
      'cache-control': 'no-cache',
      'cloudflare-cdn-cache-control': 'max-age=60, stale-while-revalidate=86400',
      'cache-tag': 'storefront-html,storefront-html-demo',
    })
  })

  // A session cookie is one visitor's: no edge rule may store it with the
  // page, or strip it from the page it stores.
  it('never marks a page that sets a cookie for the edge', async () => {
    const headers = { 'cache-control': NITRO_SWR, 'content-type': 'text/html;charset=utf-8', 'set-cookie': 'nuxt-auth-session=sealed; Path=/; HttpOnly' }

    expect(await respond('/products/12/phone', { headers })).toEqual({
      'cache-control': 'private, no-store',
      'cloudflare-cdn-cache-control': undefined,
      'cache-tag': undefined,
    })
  })

  it('marks the page payload a client navigation fetches', async () => {
    const headers = { 'cache-control': NITRO_SWR, 'content-type': 'application/json' }

    expect((await respond('/blog/_payload.json?_b=abc', { headers }))['cache-tag']).toBe('storefront-html,storefront-html-demo')
  })

  it('replaces the headers of the 304 h3 sends itself on a revalidation', async () => {
    const response = await respond('/', { status: 304, headers: { 'cache-control': 'public, max-age=300, s-maxage=300' } })

    expect(response).toMatchObject({
      'cache-control': 'no-cache',
      'cloudflare-cdn-cache-control': 'max-age=60, stale-while-revalidate=86400',
    })
  })

  it.each<[string, string, Respond]>([
    ['an uncached page (account, checkout)', '/account', {}],
    ['a response that did not come from Nitro\'s page cache', '/', { headers: { 'content-type': 'text/html' } }],
    ['markdown served on a page URL', '/products', { headers: { 'cache-control': NITRO_SWR, 'content-type': 'text/markdown; charset=utf-8' } }],
    ['an API response with its own SWR cache', '/api/products', {}],
    ['an error', '/', { status: 404 }],
    ['a POST', '/', { method: 'POST' }],
    ['a tenant-less request', '/', { tenant: null }],
  ])('leaves %s without an edge directive', async (_label, url, options) => {
    expect((await respond(url, options))['cloudflare-cdn-cache-control']).toBeUndefined()
  })

  it.each<[string, string, Respond]>([
    ['a page rendered with the visitor\'s session', '/account', { headers: { 'content-type': 'text/html;charset=utf-8' } }],
    ['its payload', '/account/_payload.json', { headers: { 'content-type': 'application/json' } }],
    ['a 404 Nitro stamped with its SWR header', '/products/999/gone', { status: 404 }],
    ['a 500 on a cached route', '/', { status: 500 }],
    ['a cached route of a tenant-less request', '/', { tenant: null }],
    ['a feed\'s 404, which Nitro\'s error handler stamps no-cache', '/en/blog/rss.xml', { status: 404, headers: { 'content-type': 'application/json', 'cache-control': 'no-cache' } }],
    ['any other error a route answers with no HTML', '/rss.xml', { status: 500, headers: { 'content-type': 'application/xml' } }],
  ])('marks %s private', async (_label, url, options) => {
    expect(await respond(url, options)).toEqual({
      'cache-control': 'private, no-store',
      'cloudflare-cdn-cache-control': undefined,
      'cache-tag': undefined,
    })
  })

  // Nitro's own five minutes are the whole time it may be kept.
  it.each<[string, Respond]>([
    ['as Nitro stamps it', { headers: { 'content-type': 'application/xml; charset=UTF-8', 'cache-control': 'max-age=300' } }],
    ['on the 304 h3 sends itself', { status: 304, headers: { 'cache-control': 'public, max-age=300, s-maxage=300' } }],
  ])('leaves the news sitemap to Nitro alone, %s', async (_label, options) => {
    expect(await respond('/news-sitemap.xml?from=google', options)).toEqual({
      'cache-control': 'no-cache',
      'cloudflare-cdn-cache-control': 'no-store',
      'cache-tag': undefined,
    })
  })

  it('marks a news sitemap that failed private, like any error', async () => {
    expect((await respond('/news-sitemap.xml', { status: 503, headers: { 'content-type': 'text/plain', 'cache-control': 'max-age=300' } }))['cache-control'])
      .toBe('private, no-store')
  })

  it.each<[string, string, Respond]>([
    ['a redirect', '/home', { status: 301, headers: { 'content-type': 'text/html', 'cache-control': 'max-age=3600' } }],
    ['an API response', '/api/products', { headers: { 'content-type': 'application/json', 'cache-control': NITRO_SWR } }],
    ['markdown with its own policy', '/products', { headers: { 'content-type': 'text/markdown', 'cache-control': 'public, max-age=300' } }],
  ])('leaves the Cache-Control of %s alone', async (_label, url, options) => {
    expect((await respond(url, options))['cache-control']).toBe(options.headers!['cache-control'])
  })

  it.each<[string, string, Respond]>([
    ['an auth answer with no caching of its own', '/api/_allauth/app/v1/auth/session', { headers: { 'content-type': 'application/json' } }],
    ['an expired session (410)', '/api/_allauth/app/v1/auth/session', { status: 410, headers: { 'content-type': 'application/json' } }],
    ['a 404 Nitro stamped with its SWR header', '/api/products/999', { status: 404, headers: { 'content-type': 'application/json', 'cache-control': NITRO_SWR } }],
    ['the bare /api', '/api', { status: 404, headers: { 'content-type': 'application/json' } }],
  ])('marks %s private', async (_label, url, options) => {
    expect((await respond(url, options))['cache-control']).toBe('private, no-store')
  })

  it.each<[string, string, Respond]>([
    ['an icon with its own policy', '/api/_nuxt_icon/lucide.json', { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=31536000' } }],
    ['a redirect', '/api/auth/oauth', { status: 302, headers: { 'content-type': 'text/html', 'cache-control': 'max-age=60' } }],
  ])('leaves the Cache-Control of %s alone', async (_label, url, options) => {
    expect((await respond(url, options))['cache-control']).toBe(options.headers!['cache-control'])
  })

  describe('a page asked for as the editor\'s preview', () => {
    const PRIVATE = { 'cache-control': 'private, no-store', 'cloudflare-cdn-cache-control': undefined, 'cache-tag': undefined }

    it('is never stored at the edge, though Nitro cached its render', async () => {
      expect(await respond('/?builder-canvas')).toEqual(PRIVATE)
      expect(await respond('/en/products?builder-canvas=1')).toEqual(PRIVATE)
      expect(await respond('/_builder/template/cart')).toEqual(PRIVATE)
      expect(await respond('/en/_builder/template/cart/_payload.json')).toEqual(PRIVATE)
    })

    it('stays private on a revalidation', async () => {
      expect(await respond('/?builder-canvas', { status: 304, headers: { 'cache-control': 'public, max-age=300, s-maxage=300' } })).toEqual(PRIVATE)
    })
  })

  it('leaves a POST to /api alone', async () => {
    expect((await respond('/api/_allauth/app/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' } }))['cache-control']).toBeUndefined()
  })

  it('does not touch a response whose headers are already sent', async () => {
    expect((await respond('/', { headersSent: true }))['cache-control']).toBe(NITRO_SWR)
  })

  describe('a render that fell back to defaults (shared/constants/degradedRender.ts)', () => {
    const PRIVATE = { 'cache-control': 'private, no-store', 'cloudflare-cdn-cache-control': undefined, 'cache-tag': undefined }
    const page = () => ({ rendered: true, cached: true, degradedRender: true, headers: { 'cache-control': NITRO_SWR, 'content-type': 'text/html;charset=utf-8' } })

    it('answers the page cache with a status it does not store, then the real one with no cache directive anywhere', async () => {
      expect(await respond('/products/12/phone', page())).toEqual(PRIVATE)
      expect(vetoStatus).toBe(DEGRADED_RENDER_STATUS)
      expect(lastStatus).toBe(200)
      expect(leftVetoHeader).toBeUndefined()
    })

    it('does the same for the payload a client navigation fetches', async () => {
      expect(await respond('/products/12/phone/_payload.json', { ...page(), headers: { 'cache-control': NITRO_SWR, 'content-type': 'application/json' } }))
        .toEqual(PRIVATE)
      expect(vetoStatus).toBe(DEGRADED_RENDER_STATUS)
      expect(lastStatus).toBe(200)
    })

    // Nitro hands every visitor who arrived during the render the same answer.
    it('gives a request that shared the render the real status, though it marked nothing', async () => {
      const shared = { status: DEGRADED_RENDER_STATUS, headers: { 'content-type': 'text/html;charset=utf-8', [DEGRADED_STATUS_HEADER]: '200' } }

      expect(await respond('/', shared)).toEqual(PRIVATE)
      expect(lastStatus).toBe(200)
      expect(leftVetoHeader).toBeUndefined()
    })

    // An error page is never stored, and its status is the answer.
    it.each([404, 500, 503])('leaves a %i error page its own status', async (status) => {
      expect(await respond('/nope', { ...page(), status })).toEqual(PRIVATE)
      expect(addedVetoHeader).toBeUndefined()
      expect(vetoStatus).toBe(status)
      expect(lastStatus).toBe(status)
    })

    it('writes no status on a render no page cache runs, which is private anyway', async () => {
      expect(await respond('/account', { ...page(), cached: false })).toEqual(PRIVATE)
      expect(vetoStatus).toBe(200)
      expect(lastStatus).toBe(200)
    })

    it('keeps a route that is no page render private: the manifest reads the theme too', async () => {
      expect(await respond('/manifest.webmanifest', { degradedRender: true, headers: { 'cache-control': 'public, max-age=0, must-revalidate', 'content-type': 'application/manifest+json' } }))
        .toEqual(PRIVATE)
      expect(lastStatus).toBe(200)
    })

    it('leaves a render that did not fall back alone', async () => {
      await respond('/', { rendered: true, cached: true })

      expect(vetoStatus).toBe(200)
      expect(lastStatus).toBe(200)
    })

    it('leaves an ordinary 503 alone', async () => {
      await respond('/', { status: 503, headers: { 'content-type': 'text/html' } })
      expect(lastStatus).toBe(503)
    })
  })
})
