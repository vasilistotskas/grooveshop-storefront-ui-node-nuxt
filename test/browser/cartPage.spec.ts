import type { BrowserContext, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { BROWSER_ACCEPT, requestAs } from '../helpers/e2e'
import { CART_PAGES, CART_STATES, WORDS, cartCookie, cartStoreUpstream, holdCart, letGo } from './cartStore'
import type { CartState } from './cartStore'
import { STORE_TEXT } from './listingStore'
import { DESIGNS, faults } from './store'
import type { Design } from './store'
import { chunkOf, holdBack, startStorefront } from './storefront'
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

/** What moved on the page, from the moment it is counted. */
type Counted = { counted: { shifts: string[], from: number } }
async function visitorOf(design: Design, word: string | undefined, state: CartState, viewport: keyof typeof VIEWPORTS = 'desktop') {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: VIEWPORTS[viewport] })
  const address = storefront.url(design, '/cart', word)
  await holdCart(visitor, address, state)
  // The store's font moves a few letters as it comes, on every page: what moves here is the sections' doing.
  await visitor.route('**/*.woff2', route => route.abort())
  // Nor is a suggested product's page read ahead: the store does not stock them.
  await visitor.route('**/products/**', route => route.abort())
  await visitor.addInitScript(() => {
    const shifts: string[] = []
    const counted = { shifts, from: 0 }
    Object.assign(window, { counted })
    new PerformanceObserver((list) => {
      for (const shift of list.getEntries() as (PerformanceEntry & { value: number, sources: { node: Node | null }[] })[]) {
        if (shift.startTime < counted.from) continue
        // The header's icons and the end of the summary settle as any page comes alive: what sections can move
        // is what is beside them in the page's main part, and the footer after it, whole.
        const moved = shift.sources.filter(({ node }) => {
          const element = node instanceof Element ? node : node?.parentElement
          return element?.closest('main')
            ? !element.closest('a[href="/checkout"], [data-testid="delivery-and-payment"]')
            : element?.matches('footer, :has(footer)')
        })
        if (moved.length) shifts.push(`${shift.value.toFixed(4)} ${moved.map(({ node }) => node instanceof Element ? node.outerHTML.slice(0, 120) : node?.textContent).join(' | ')}`)
      }
    }).observe({ type: 'layout-shift', buffered: true })
  })
  return { visitor, address }
}
const live = (page: Page) => page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
async function open(visitor: BrowserContext, address: string) {
  const page = await visitor.newPage()
  page.setDefaultTimeout(15000)
  const response = await page.goto(address)
  expect(response!.status()).toBe(200)
  await live(page)
  return page
}
/**
 * Opens the page and starts to count what moves once the browser has drawn all the server sent: its scripts wait till
 * then, since a line drawn while its last part is still on the way moves by itself, with no script and no section.
 */
async function openDrawn(visitor: BrowserContext, address: string) {
  const { promise, resolve } = Promise.withResolvers<true>()
  await visitor.route('**/_nuxt/*.js', async (route) => {
    await promise
    await route.fallback()
  })
  const page = await visitor.newPage()
  page.setDefaultTimeout(15000)
  await page.goto(address, { waitUntil: 'commit' })
  await page.waitForFunction(() => document.readyState === 'interactive')
  await drawn(page)
  // By its own time: the browser tells of a shift a moment after it.
  await page.evaluate(() => {
    const { counted } = window as unknown as Counted
    counted.from = performance.now()
    counted.shifts.length = 0
  })
  resolve(true)
  await live(page)
  return page
}
/** Once what was just done to the page is drawn, and the frame's layout shifts are told. */
const drawn = (page: Page) => page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve)))))
/** Once the room kept for the sections is let go. */
const placeLetGo = (page: Page) => page.locator('.h-lvh').waitFor({ state: 'detached' })
async function shiftsOf(page: Page) {
  await drawn(page)
  return page.evaluate(() => (window as unknown as Counted).counted.shifts)
}
/** What the page's main part says, a line each. */
const wordsOf = async (page: Page) => (await page.locator('#main-content').innerText()).split('\n').map(line => line.trim()).filter(Boolean)
/** The words of `wanted` the page has, in its order. */
const among = (words: string[], wanted: readonly string[]) => words.filter(word => wanted.includes(word))
const mainOf = (html: string) => html.slice(html.indexOf('id="main-content"'), html.indexOf('</main>'))
  // What is made anew for every answer: the ids Vue and Reka UI count.
  .replace(/\bv-\d+(?:-\d+)*/g, 'v-0')

/** The summary's button; the phone's bar has one of its own. */
const CHECKOUT = 'a[href="/checkout"]:not([data-dock] a)'

/** The ways a section goes wrong in the browser, as its setup. */
const FAULTS = [
  ['in setup', 'throw new Error("a fault in a section")'],
  ['after an await', 'return Promise.resolve().then(() => { throw new Error("a fault in a section") })'],
  ['while it is drawn', 'return () => { throw new Error("a fault in a section") }'],
  ['on an update', 'const app = window.useNuxtApp(); const cart = app.$pinia.state.value.cart; return () => { if (cart.cart.items.length < 2) throw new Error("a fault in a section"); return null }'],
] as const

/** The scripts a saved cart asks for beyond the cart's own, and what each of them draws. */
const SCRIPTS = [
  ['the script of the open slot', 'components/PageSection/OpenSlotElements.vue', WORDS.badge],
  ['the script of an element in it', 'components/PageSection/Element/Ui.vue', WORDS.badge],
  ['the script of the sections\' frame', { default: 'components/Chrome/PageFrame.vue', ekfyseosfyteias: 'components/Chrome/PageFrame.vue', webside: 'components/variants/webside/Page/Frame.vue' }, WORDS.last],
] as const

describe.concurrent.each(DESIGNS)('the cart in the design %s', (design) => {
  it.each(CART_STATES)('that no store saved is the design\'s own when it is %s, and the same when its page cannot be read or is late', async (state) => {
    const html = async (word?: string) => {
      const { hostname, port } = new URL(storefront.url(design, '/', word))
      const { body } = await requestAs(new URL('/cart', `http://127.0.0.1:${port}`), hostname, { ...BROWSER_ACCEPT, cookie: cartCookie(state) })
      return mainOf(body)
    }
    const own = await html()
    expect(own).toContain('<h1')
    expect(own).not.toContain('h-lvh')
    expect(await html('unreadable')).toBe(own)
    // Its document has not come yet: the cart did not wait for it.
    expect(await html(`slow-${state}`)).toBe(own)
    letGo(design, `slow-${state}`)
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
      const page = await openDrawn(visitor, address)
      await page.getByText(WORDS.last).waitFor({ state: 'attached' })
      expect(await shiftsOf(page)).toEqual([])
      // No room is left once the visitor has read to the end.
      await page.locator('footer').last().scrollIntoViewIfNeeded()
      await placeLetGo(page)
      expect(await shiftsOf(page)).toEqual([])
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
    // The suggestions hold the sections up for the second they have.
    const suggested = visitor.waitForEvent('response', answer => answer.url().includes('/api/recommendations?'))
    const page = await openDrawn(visitor, address)
    await page.evaluate(() => {
      // A browser that keeps what is read in its place by itself (scroll anchoring, not every one has it) hides a jump.
      document.documentElement.style.overflowAnchor = 'none'
      window.scrollTo(0, document.documentElement.scrollHeight)
    })
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    expect(await shiftsOf(page)).toEqual([])
    letGo(design, 'waits')
    await page.evaluate(() => window.scrollTo(0, 0))
    await placeLetGo(page)
    expect(await shiftsOf(page)).toEqual([])
    // Those that came too late are not pushed in.
    await (await suggested).finished()
    await drawn(page)
    expect(await page.locator('[id^="product-suggestions"]').count()).toBe(0)
    await visitor.close()
  }, 30000)

  it.each(FAULTS)('and the sections beside it stay when one throws %s', async (_, setup) => {
    const { visitor, address } = await visitorOf(design, 'faulty', 'full')
    await visitor.route(`**${chunkOf('components/PageSection/CtaBanner.vue')}`, route => route.fulfill({ contentType: 'text/javascript', body: `export default { setup() { ${setup} } }` }))
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    const reported = page.waitForResponse(answer => answer.url().endsWith('/api/_evlog/ingest') && Boolean(answer.request().postData()?.includes('a fault in a section')))
    await page.goto(address)
    await live(page)
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    await page.evaluate(() => {
      const { cart } = window.useNuxtApp!().$pinia.state.value as { cart: { cart: { items: unknown[] } } }
      cart.cart.items = cart.cart.items.slice(0, 1)
    })
    await drawn(page)
    expect(among(await wordsOf(page), [WORDS.below, WORDS.last])).toEqual([WORDS.below, WORDS.last])
    expect(await page.locator(`#main-content ${CHECKOUT}`).count()).toBe(1)
    await reported
    await visitor.close()
  }, 30000)

  it('waits no longer for a section that does not come than the others can be asked to, and has it when it does', async () => {
    const { visitor, address } = await visitorOf(design, 'faulty', 'full')
    const { arrives } = await holdBack(visitor, 'components/PageSection/CtaBanner.vue')
    const page = await open(visitor, address)
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    expect(among(await wordsOf(page), [WORDS.below, WORDS.banner, WORDS.last])).toEqual([WORDS.below, WORDS.last])
    arrives()
    await page.getByText(WORDS.banner).waitFor({ state: 'attached' })
    expect(among(await wordsOf(page), [WORDS.below, WORDS.banner, WORDS.last])).toEqual([WORDS.below, WORDS.banner, WORDS.last])
    await visitor.close()
  }, 30000)

  it.each(SCRIPTS)('is live, with its bar, its message and a way in from a link, while %s has not come', async (_, script, shows) => {
    const { visitor, address } = await visitorOf(design, 'long', 'full', 'phone')
    const { arrives } = await holdBack(visitor, typeof script === 'string' ? script : script[design])
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    await page.goto(`${address}?paymentError=order`, { waitUntil: 'commit' })
    await live(page)
    await page.locator('[data-dock="bar"] a[href="/checkout"]').waitFor()
    // It said what became of the payment, and took it off the address.
    await page.waitForURL(url => !url.searchParams.has('paymentError'))
    // What the server drew of the store's elements stays.
    await page.getByText(WORDS.badge).waitFor()
    if (shows === WORDS.badge) await page.getByText(WORDS.last).waitFor({ state: 'attached' })

    const inside = await visitor.newPage()
    inside.setDefaultTimeout(15000)
    // A page that asks for none of these scripts itself.
    await inside.goto(address.replace('/cart', '/blog'))
    await live(inside)
    await inside.evaluate(() => void window.useNuxtApp!().$router.push('/cart'))
    await inside.locator(`#main-content ${CHECKOUT}`).waitFor()
    await inside.locator('[data-dock="bar"] a[href="/checkout"]').waitFor()
    expect(await inside.getByText(shows).count()).toBe(0)

    arrives()
    await inside.getByText(shows).waitFor({ state: 'attached' })
    await visitor.close()
  }, 60000)

  it('is live, by its address and from a link, on the scripts of a cart no store saved alone', async () => {
    const enter = async (visitor: BrowserContext, address: string) => {
      const inside = await visitor.newPage()
      inside.setDefaultTimeout(15000)
      await inside.goto(address.replace('/cart', '/blog'))
      await live(inside)
      await inside.evaluate(() => void window.useNuxtApp!().$router.push('/cart'))
      await inside.locator('[data-dock="bar"] a[href="/checkout"]').waitFor()
      const page = await open(visitor, address)
      await page.locator('[data-dock="bar"] a[href="/checkout"]').waitFor()
      return Promise.all([inside, page].map(opened => opened.locator('h1').count()))
    }
    const unsaved = await visitorOf(design, undefined, 'full', 'phone')
    const own = new Set<string>()
    unsaved.visitor.on('request', request => own.add(new URL(request.url()).pathname))
    await enter(unsaved.visitor, unsaved.address)
    await unsaved.visitor.close()

    const saved = await visitorOf(design, 'long', 'full', 'phone')
    await saved.visitor.route(url => url.pathname.endsWith('.js') && !own.has(url.pathname), () => {})
    expect(await enter(saved.visitor, saved.address)).toEqual([1, 1])
    await saved.visitor.close()
  }, 60000)

  it('has its lines, its empty state and its bar when the scripts of the store\'s elements never come and the cart is emptied', async () => {
    const { visitor, address } = await visitorOf(design, 'long', 'full', 'phone')
    await holdBack(visitor, SCRIPTS[0][1])
    const page = await open(visitor, address)
    await page.evaluate(() => {
      const { cart } = window.useNuxtApp!().$pinia.state.value as { cart: { cart: { items: unknown[] } } }
      cart.cart.items = []
    })
    await page.getByText('Το καλάθι σου είναι άδειο').waitFor()
    expect(await page.getByText(WORDS.badge).count()).toBe(0)
    expect(await page.locator('[data-dock="bar"]').count()).toBe(0)
    await visitor.close()
  }, 30000)

  it.each([
    ['throws', 'export default { setup() { throw new Error("a fault in a section") } }'],
    ['is lost on the way', undefined],
  ])('is whole when the script of the store\'s elements %s', async (_, body) => {
    const { visitor, address } = await visitorOf(design, 'long', 'full')
    await visitor.route(`**${chunkOf('components/PageSection/Element/Ui.vue')}`, route => body ? route.fulfill({ contentType: 'text/javascript', body }) : route.abort())
    const page = await open(visitor, address)
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    expect(await page.locator(`#main-content ${CHECKOUT}`).count()).toBe(1)
    expect(among(await wordsOf(page), [WORDS.below, WORDS.last])).toEqual([WORDS.below, WORDS.last])
    await visitor.close()
  }, 30000)

  it('counts the suggested products as shown once the visitor has scrolled to them', async () => {
    const { visitor, address } = await visitorOf(design, 'long', 'full', 'phone')
    const counted: string[] = []
    visitor.on('request', request => request.url().endsWith('/api/analytics/recommendation-event') && counted.push(request.postData()!))
    const page = await open(visitor, address)
    const strip = page.getByRole('heading', { name: 'Πρόσθεσε στην παραγγελία σου' })
    await strip.waitFor({ state: 'attached' })
    await drawn(page)
    expect(counted).toEqual([])
    const shown = page.waitForRequest('**/api/analytics/recommendation-event')
    await strip.evaluate(heading => heading.closest('section')!.scrollIntoView({ block: 'center' }))
    expect((await shown).postDataJSON()).toMatchObject({ surface: 'cart', kind: 'impression' })
    await visitor.close()
  }, 30000)

  it('opens inside the store as it does by its address, and without its page when that is late', async () => {
    for (const [word, sections] of [['long', true], ['never', false], ['slow-inside', false]] as const) {
      const { visitor, address } = await visitorOf(design, word, 'full')
      const page = await open(visitor, address.replace('/cart', '/contact'))
      await page.evaluate(() => void window.useNuxtApp!().$router.push('/cart'))
      await page.locator(`#main-content ${CHECKOUT}`).waitFor()
      if (sections) await page.getByText(WORDS.last).waitFor({ state: 'attached' })
      // One that comes later changes nothing: the cart is in use.
      if (word === 'slow-inside') letGo(design, word)
      await drawn(page)
      expect((await wordsOf(page)).includes(WORDS.below)).toBe(sections)
      expect(await page.locator('h1').count()).toBe(1)
      await visitor.close()
    }
  }, 60000)
})

it('no page was answered wrongly, and each section that threw was reported', async () => {
  // These stores' pages fail, or are late, on purpose.
  const lines = () => [...faults].filter(line => !/"tenantName":"(?:unreadable|strangers|slow-[a-z]+|fails-[a-z]+)\./i.test(line) && !/builder\/published\/[\w-]+\?locale=(?:el|en)\\*": 503/.test(line))
  const thrown = (ours: boolean) => lines().filter(line => line.includes('a fault in a section') === ours)
  // Each fault above, and the one in the store's elements.
  await vi.waitFor(() => expect(thrown(true)).toHaveLength((FAULTS.length + 1) * DESIGNS.length))
  expect(thrown(false)).toEqual([])
})
