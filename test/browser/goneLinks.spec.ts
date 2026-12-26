import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { storeWithFeatures } from '../fixtures/tenantConfig'
import { sendJson } from '../helpers/e2e'
import { blogStoreUpstream } from './blogStore'
import { DESIGNS, SCHEMA, designOf } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A link inside the store to something that is not there any more ends where
 * the same address opened directly does: on the store's own 404, or on its
 * page for a fault when the read failed. The browser draws the page of a link
 * itself, and used to leave it empty between the header and the footer.
 */
let storefront: Storefront

/** Nothing of that id or slug is in the store; `down` is what Django cannot read. A store under `bare.` has no offers and no English. */
const GONE = /\/(?:998|999|gone|down|about)(?:\/|$)/

function upstream(req: IncomingMessage, res: ServerResponse, url: URL): void {
  const path = url.pathname.replace('/api/v1', '')
  const domain = url.searchParams.get('domain') ?? ''
  if (path === '/tenant/resolve' && domain.startsWith('bare.')) {
    return sendJson(res, { ...storeWithFeatures(['promotions'], domain), schemaName: SCHEMA[designOf(domain)!], availableLocales: ['el'] })
  }
  if (path === '/redirects') {
    return sendJson(res, {
      '/products/998/old-lamp': { to: '/products', permanent: true },
    })
  }
  if (!GONE.test(path)) return blogStoreUpstream(req, res, url)
  if (path.endsWith('/down')) return sendJson(res, { detail: 'Service unavailable.' }, 503)
  sendJson(res, { detail: 'Not found.', ...(path.startsWith('/builder/') && { code: 'page_not_published' }) }, 404)
}

beforeAll(async () => {
  storefront = await startStorefront({ upstream })
})
afterAll(async () => {
  await storefront?.stop()
})

/** What stands between the header and the footer: the page's heading and the code it shows. */
const shown = (page: Page) => page.locator('main').first().evaluate(main => ({
  heading: main.querySelector('h1')?.textContent?.trim(),
  // Large, a digit an element.
  code: [...main.querySelectorAll('h1, p')].map(node => node.textContent!.replace(/\s/g, '')).find(text => /^(?:404|503)$/.test(text)),
}))
const settled = (page: Page) => page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)

describe.concurrent.each(DESIGNS)('a link inside the store of %s', (design) => {
  /** The page of an address opened directly: what the server says of it. */
  async function direct(address: string) {
    const page = await storefront.browser.newPage()
    const heads: string[] = []
    page.on('request', req => req.method() === 'HEAD' && heads.push(req.url()))
    const response = await page.goto(storefront.url(design, address))
    await settled(page)
    const found = await shown(page)
    const fatal = await page.evaluate(() => (window.useNuxtApp!().payload.error as { fatal?: boolean } | undefined)?.fatal ?? false)
    await page.close()
    return { status: response!.status(), fatal, heads, ...found }
  }

  it.each([
    ['a page the store made', '/gone'],
    ['a page of the design that is not published', '/about'],
    ['a text of the store', '/info/gone'],
    ['a product', '/products/999/lamp'],
    ['a category', '/products/category/999/lamps'],
    ['a post', '/blog/post/999/guide'],
    ['a category of the blog', '/blog/category/999/guides'],
    ['an author', '/blog/author/999'],
  ])('to %s that is gone shows the 404 the address itself does, and back works', async (_what, address) => {
    const own = await direct(address)
    // The server says so without a fault of its own in its log, and hydration does not ask again.
    expect(own).toEqual({ status: 404, fatal: false, heads: [], heading: expect.stringMatching(/\S/), code: '404' })

    const page = await storefront.browser.newPage()
    await page.goto(storefront.url(design, '/contact'))
    await settled(page)
    const before = await shown(page)
    // As a link of the store does, without loading the page anew.
    await page.evaluate(path => void window.useNuxtApp!().$router.push(path).catch(() => undefined), address)

    await vi.waitFor(async () => expect(await shown(page)).toEqual({ heading: own.heading, code: '404' }), { timeout: 15000, interval: 100 })
    expect(new URL(page.url()).pathname).toBe(address)
    await page.goBack()
    await vi.waitFor(async () => expect(await shown(page)).toEqual(before), { timeout: 15000, interval: 100 })
    await page.close()
  })

  it('to a removed product the store redirects lands on the new page, and back works', async () => {
    const page = await storefront.browser.newPage()
    await page.goto(storefront.url(design, '/contact'))
    await settled(page)
    const before = await shown(page)

    await page.evaluate(() => void window.useNuxtApp!().$router.push('/products/998/old-lamp?utm_source=menu#top').catch(() => undefined))

    await vi.waitFor(() => {
      const landed = new URL(page.url())
      expect([landed.pathname, landed.search, landed.hash]).toEqual(['/products', '?utm_source=menu', '#top'])
    }, { timeout: 15000, interval: 100 })
    await settled(page)
    await vi.waitFor(async () => expect(await shown(page)).toEqual({ heading: expect.stringMatching(/\S/), code: undefined }), { timeout: 15000, interval: 100 })

    await page.goBack()
    await settled(page)
    await vi.waitFor(async () => expect(await shown(page)).toEqual(before), { timeout: 15000, interval: 100 })
    await page.close()
  })

  // Refused before the page is drawn (`createFeatureGate`, `locale-available`): the link did nothing at all.
  it.each([
    ['a page of a feature the store turned off', '/offers'],
    ['a language the store does not have', '/en/contact'],
  ])('to %s shows the 404, at its address', async (_what, address) => {
    const page = await storefront.browser.newPage()
    await page.goto(storefront.url(design, '/contact', 'bare'))
    await settled(page)
    await page.evaluate(path => void window.useNuxtApp!().$router.push(path).catch(() => undefined), address)

    await vi.waitFor(async () => expect((await shown(page)).code).toBe('404'), { timeout: 15000, interval: 100 })
    expect(new URL(page.url()).pathname).toBe(address)
    await page.close()
  })

  it.each([
    ['/info/privacy', '/privacy-policy'],
    ['/en/info/privacy', '/en/privacy-policy'],
  ])('to a text with a page of its own, %s, ends on it, and the server moves there for good', async (address, own) => {
    const response = await storefront.browser.newContext().then(context => context.request.get(storefront.url(design, address), { maxRedirects: 0 }))
    expect([response.status(), response.headers().location]).toEqual([301, own])

    const page = await storefront.browser.newPage()
    await page.goto(storefront.url(design, '/contact'))
    await settled(page)
    await page.evaluate(path => void window.useNuxtApp!().$router.push(path).catch(() => undefined), address)
    await vi.waitFor(() => expect(new URL(page.url()).pathname).toBe(own), { timeout: 15000, interval: 100 })
    await vi.waitFor(async () => expect(await shown(page)).toMatchObject({ code: undefined }), { timeout: 15000, interval: 100 })
    await page.close()
  })

  it('to a page whose read fails shows the page for a fault', async () => {
    const page = await storefront.browser.newPage()
    await page.goto(storefront.url(design, '/contact'))
    await settled(page)
    await page.evaluate(() => void window.useNuxtApp!().$router.push('/info/down').catch(() => undefined))

    const { heading } = await direct('/info/down')
    await vi.waitFor(async () => expect(await shown(page)).toEqual({ heading, code: '503' }), { timeout: 15000, interval: 100 })
    await page.close()
  })
})
