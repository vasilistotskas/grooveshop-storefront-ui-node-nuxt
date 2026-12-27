import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { makeCart } from '../fixtures/cart'
import { fixtureUuid } from '../fixtures/product'
import { makeUserDetails } from '../fixtures/user'
import { sendJson } from '../helpers/e2e'
import { accountStoreUpstream, signIn } from './accountStore'
import { PAGE_LIMIT_MS, followRequests, inTime } from './inTime'
import { DESIGNS } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * Products of another cart that did not fit in the shopper's (#963): Django tells
 * it in one answer, and the shopper is told, once, whichever of their requests is
 * the first to be answered with it. That may be one of the browser, of the server
 * as it draws a page, of a page that turns out to be a redirect, or of a link to a
 * cart, which draws none. The page says it in its own language, whatever Django
 * was asked in.
 */
const NOTICE = {
  el: 'Κάποια προϊόντα έμειναν εκτός, γιατί δεν χωρούσαν στο καλάθι σου.',
  en: 'Some products were left out because they did not fit in your cart.',
}
const DJANGOS_WORDS = 'Django\'s own words'

/** The stores, by the first word of their host, whose next answer with the shopper's cart tells it. */
const untold = new Set<string>()
const said = (host: string) => untold.delete(host) ? DJANGOS_WORDS : null
/** Begins the stores whose shopper keeps the site in English: an address without a language is redirected. */
const IN_ENGLISH = 'english'

let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({
    upstream: (req, res, url) => {
      const host = String(req.headers['x-forwarded-host'])
      const path = url.pathname.replace('/api/v1', '')
      const signedIn = Boolean(req.headers.authorization)
      if (path === '/cart' && req.method === 'GET') return sendJson(res, makeCart({ mergeWarning: signedIn ? said(host) : null }))
      if (path === '/cart/claim') return sendJson(res, { cart: makeCart({ mergeWarning: said(host) }), merged: true })
      if (signedIn && host.startsWith(IN_ENGLISH) && path === '/user/account/9') return sendJson(res, makeUserDetails({ id: 9, languageCode: 'en' }))
      accountStoreUpstream(req, res, url)
    },
  })
})
afterAll(async () => {
  await storefront?.stop()
})

const live = (page: Page) => page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
const notice = (page: Page, language: keyof typeof NOTICE) => page.getByText(NOTICE[language], { exact: true }).filter({ visible: true })

/**
 * Opens `address` in the store of `word`, already signed in or not, whose next answer with the cart has the notice, and does
 * `act`. Gives where the notice was seen, how often it stands there, what is kept of it, and how often the page has it once it is loaded again.
 */
const told = (design: Design, word: string, address: string, { member, language = 'el' }: { member: boolean, language?: keyof typeof NOTICE }, act = async (_page: Page) => {}) =>
  inTime(`${design} ${address}`, PAGE_LIMIT_MS, async ({ at, open }) => {
    const visitor = await storefront.browser.newContext({ locale: 'el-GR' })
    try {
      const store = storefront.url(design, '/', word)
      if (member) await signIn(visitor, store)
      untold.add(new URL(store).hostname)
      const page = await visitor.newPage()
      followRequests(page, open)
      at('opening it')
      await page.goto(storefront.url(design, address, word))
      await live(page)
      at('looking for the notice')
      await act(page)
      await notice(page, language).first().waitFor()
      const seen = { at: new URL(page.url()).pathname, times: await notice(page, language).count(), kept: (await visitor.cookies()).filter(({ name }) => name === 'cart-notice') }
      at('loading the page again')
      await page.reload()
      await live(page)
      // Behind what the page does once it is ready, when it would show one.
      await page.evaluate(() => new Promise(resolve => requestIdleCallback(() => requestAnimationFrame(resolve))))
      return { ...seen, again: await notice(page, language).count() }
    }
    finally {
      await visitor.close()
    }
  })
const ONCE = { times: 1, kept: [], again: 0 }

describe.concurrent.each(DESIGNS)('in the design %s the shopper is told what did not fit', (design) => {
  it('as they sign in, once, though the cart is read twice, and until they close it', async () => {
    let reads = 0
    const seen = await told(design, 'signs-in', '/account/login', { member: false }, async (page) => {
      page.on('response', response => new URL(response.url()).pathname === '/api/cart' && reads++)
      const form = page.locator('form').filter({ has: page.locator('input[name="password"]') })
      await form.locator('input[name="email"]').fill('shopper@example.com')
      await form.locator('input[name="password"]').fill('a-test-password')
      await form.locator('input[name="password"]').press('Enter')
      await page.waitForURL(url => url.pathname !== '/account/login')
      await vi.waitFor(() => expect(reads).toBeGreaterThan(1), { timeout: 10_000 })
    })
    expect(seen).toEqual({ ...ONCE, at: '/account' })
  })

  it('on the page the server draws with the answer', async () => {
    expect(await told(design, 'drawn', '/cart', { member: true })).toEqual({ ...ONCE, at: '/cart' })
  })

  it('on the page they are redirected to, when the server had the answer before the redirect', async () => {
    expect(await told(design, `${IN_ENGLISH}-at-the-cart`, '/cart', { member: true, language: 'en' })).toEqual({ ...ONCE, at: '/en/cart' })
  })

  it.each([
    ['/cart', '', 'el'],
    ['/en/cart', '&locale=en', 'en'],
  ] as const)('on the cart page a link to a cart leads to, in the link\'s language: %s', async (at, locale, language) => {
    expect(await told(design, `by-link-${language}`, `/cart/claim?uuid=${fixtureUuid(2, 9)}${locale}`, { member: false, language })).toEqual({ ...ONCE, at })
  })

  it('in the language the page turns to as they sign in', async () => {
    const seen = await told(design, `${IN_ENGLISH}-at-sign-in`, '/account/login', { member: false, language: 'en' }, async (page) => {
      const form = page.locator('form').filter({ has: page.locator('input[name="password"]') })
      await form.locator('input[name="email"]').fill('shopper@example.com')
      await form.locator('input[name="password"]').fill('a-test-password')
      await form.locator('input[name="password"]').press('Enter')
      await page.waitForURL(url => url.pathname === '/en/account')
    })
    expect(seen).toEqual({ ...ONCE, at: '/en/account' })
  })
})
