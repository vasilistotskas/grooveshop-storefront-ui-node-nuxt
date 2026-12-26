import type { BrowserContext, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { CART_PAGES, CART_STATES, WORDS, cartStoreUpstream, holdCart } from './cartStore'
import type { CartState } from './cartStore'
import { STORE_TEXT } from './listingStore'
import { DESIGNS, faults } from './store'
import type { Design } from './store'
import { chunkOf, startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * The cart as a template of the page builder, on the production build: with no
 * document it is the design's own, byte for byte whatever the reason; with one,
 * the cart is there whatever the store's sections do, and nothing a visitor
 * sees moves when they come.
 */
let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({ upstream: cartStoreUpstream })
})
afterAll(async () => {
  await storefront?.stop()
})

const VIEWPORTS = { phone: { width: 390, height: 844 }, tablet: { width: 768, height: 1024 }, desktop: { width: 1440, height: 900 } } as const

async function visitorOf(design: Design, word: string | undefined, state: CartState, viewport: keyof typeof VIEWPORTS = 'desktop') {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: VIEWPORTS[viewport] })
  const address = storefront.url(design, '/cart', word)
  await holdCart(visitor, address, state)
  await visitor.addInitScript(() => {
    const shifts: string[] = []
    Object.assign(window, { shifts })
    new PerformanceObserver((list) => {
      for (const shift of list.getEntries() as (PerformanceEntry & { value: number, sources: { node: Element | null }[] })[]) {
        shifts.push(`${shift.value.toFixed(4)} ${shift.sources.map(({ node }) => node?.outerHTML?.slice(0, 120)).join(' | ')}`)
      }
    }).observe({ type: 'layout-shift', buffered: true })
  })
  return { visitor, address }
}
const ready = async (page: Page) => {
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  await page.waitForLoadState('networkidle')
}
async function open(visitor: BrowserContext, address: string) {
  const page = await visitor.newPage()
  page.setDefaultTimeout(15000)
  const response = await page.goto(address)
  expect(response!.status()).toBe(200)
  await ready(page)
  return page
}
const shiftsOf = (page: Page) => page.evaluate(() => (window as unknown as { shifts: string[] }).shifts)
/** What the page's main part says, a line each. */
const wordsOf = async (page: Page) => (await page.locator('#main-content').innerText()).split('\n').map(line => line.trim()).filter(Boolean)
/** The words of `wanted` the page has, in its order. */
const among = (words: string[], wanted: readonly string[]) => words.filter(word => wanted.includes(word))
const mainOf = (html: string) => html.slice(html.indexOf('id="main-content"'), html.indexOf('</main>'))
  // What is made anew for every answer: the ids Vue and Reka UI count.
  .replace(/\bv-\d+(?:-\d+)*/g, 'v-0')

const CHECKOUT = 'a[href="/checkout"]'

describe.each(DESIGNS)('the cart in the design %s', (design) => {
  it.each(CART_STATES)('that no store saved is the design\'s own when it is %s, and the same when its page cannot be read or is late', async (state) => {
    const html = async (word?: string) => {
      const { visitor, address } = await visitorOf(design, word, state)
      const body = await visitor.request.get(address).then(answer => answer.text())
      await visitor.close()
      return mainOf(body)
    }
    const own = await html()
    expect(own).toContain('<h1')
    expect(own).not.toContain('h-lvh')
    expect(await html('unreadable')).toBe(own)
    const from = Date.now()
    expect(await html('slow')).toBe(own)
    // Asked for once, for a second.
    expect(Date.now() - from).toBeLessThan(2400)
  }, 30000)

  it.each(CART_PAGES)('is there once and first, with the way to the checkout, as saved: %s', async (word) => {
    const { visitor, address } = await visitorOf(design, word, 'full')
    const page = await open(visitor, address)
    expect(await page.locator('h1').count()).toBe(1)
    expect(await page.locator(`#main-content ${CHECKOUT}`).count()).toBe(1)
    const withText = !['never', 'unreadable', 'empty', 'asis'].includes(word)
    if (withText) await page.getByText(STORE_TEXT).waitFor()
    const text = await page.locator('#main-content').innerText()
    expect(text.includes(STORE_TEXT)).toBe(withText)
    const [checkout, section] = await Promise.all([page.locator(`#main-content ${CHECKOUT}`), page.getByText(STORE_TEXT)].map(part => part.count().then(found => found ? part.boundingBox() : null)))
    expect((section?.y ?? Infinity) > checkout!.y).toBe(true)
    // What a private page does not take is not drawn: a hero, another page's part.
    expect(text).not.toContain('Τίτλος του καταστήματος')
    await visitor.close()
  }, 30000)

  it.each(Object.keys(VIEWPORTS) as (keyof typeof VIEWPORTS)[])('has the store\'s sections with nothing moving when they come, on a %s', async (viewport) => {
    for (const [word, state] of [['long', 'full'], ['short', 'full'], ['long', 'empty'], ['short', 'empty']] as const) {
      const { visitor, address } = await visitorOf(design, word, state, viewport)
      const page = await open(visitor, address)
      await page.getByText(WORDS.last).waitFor({ state: 'attached' })
      expect(await shiftsOf(page)).toEqual([])
      // No room is left once the visitor has read to the end.
      await page.locator('footer').last().scrollIntoViewIfNeeded()
      await page.waitForTimeout(300)
      expect(await shiftsOf(page)).toEqual([])
      expect(await page.locator('.h-lvh').count()).toBe(0)
      const words = await wordsOf(page)
      // The extras of a cart that holds nothing are not drawn.
      expect(among(words, [WORDS.badge, WORDS.below, WORDS.last])).toEqual([
        ...(word === 'long' && state === 'full' ? [WORDS.badge] : []),
        ...(word === 'long' ? [WORDS.below] : []),
        WORDS.last,
      ])
      await visitor.close()
    }
  }, 90000)

  it('keeps its place for a visitor who scrolled to the end before they came', async () => {
    const { visitor, address } = await visitorOf(design, 'waits', 'empty', 'phone')
    // The suggestions hold the sections up for a second.
    const page = await visitor.newPage()
    await page.goto(address, { waitUntil: 'commit' })
    await page.locator('footer').last().waitFor()
    await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    await page.waitForTimeout(500)
    expect(await shiftsOf(page)).toEqual([])
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(300)
    expect(await shiftsOf(page)).toEqual([])
    expect(await page.locator('.h-lvh').count()).toBe(0)
    // Those that came too late are not pushed in.
    await page.waitForTimeout(1500)
    expect(await page.locator('[id^="product-suggestions"]').count()).toBe(0)
    await visitor.close()
  }, 30000)

  it.each([
    ['in setup', 'throw new Error("a fault in a section")'],
    ['after an await', 'return Promise.resolve().then(() => { throw new Error("a fault in a section") })'],
    ['while it is drawn', 'return () => { throw new Error("a fault in a section") }'],
    ['on an update', 'const app = window.useNuxtApp(); const cart = app.$pinia.state.value.cart; return () => { if (cart.cart.items.length < 2) throw new Error("a fault in a section"); return null }'],
  ])('and the sections beside it stay when one throws %s', async (_, setup) => {
    const { visitor, address } = await visitorOf(design, 'faulty', 'full')
    await visitor.route(`**${chunkOf('components/PageSection/CtaBanner.vue')}`, route => route.fulfill({ contentType: 'text/javascript', body: `export default { setup() { ${setup} } }` }))
    const page = await open(visitor, address)
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    await page.evaluate(() => {
      const { cart } = window.useNuxtApp!().$pinia.state.value as { cart: { cart: { items: unknown[] } } }
      cart.cart.items = cart.cart.items.slice(0, 1)
    })
    await page.waitForTimeout(200)
    expect(among(await wordsOf(page), [WORDS.below, WORDS.last])).toEqual([WORDS.below, WORDS.last])
    expect(await page.locator(`#main-content ${CHECKOUT}`).count()).toBe(1)
    await visitor.close()
  }, 30000)

  it('opens inside the store as it does by its address, and without its page when that is late', async () => {
    for (const [word, sections] of [['long', true], ['never', false], ['slow', false]] as const) {
      const { visitor, address } = await visitorOf(design, word, 'full')
      const page = await open(visitor, address.replace('/cart', '/contact'))
      const from = Date.now()
      await page.evaluate(() => void window.useNuxtApp!().$router.push('/cart'))
      await page.locator(`#main-content ${CHECKOUT}`).waitFor()
      expect(Date.now() - from).toBeLessThan(2400)
      if (sections) await page.getByText(WORDS.last).waitFor({ state: 'attached' })
      await ready(page)
      expect((await wordsOf(page)).includes(WORDS.below)).toBe(sections)
      expect(await page.locator('h1').count()).toBe(1)
      await visitor.close()
    }
  }, 60000)
})

it('no page was answered wrongly', () => {
  // The read that fails on purpose, and the one that is late, are the storefront's to log.
  expect([...faults].filter(line => !line.includes('/builder/pages/cart') && !line.includes('/builder/published/cart'))).toEqual([])
})
