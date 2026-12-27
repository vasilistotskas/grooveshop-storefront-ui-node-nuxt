import type { BrowserContext, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { signIn } from './accountStore'
import { atRest } from './atRest'
import { BROWSER_ACCEPT, requestAs, sendJson } from '../helpers/e2e'
import { CARTS, CART_PAGES, CART_STATES, WORDS, cartCookie, cartStoreUpstream, holdCart, letGo } from './cartStore'
import type { CartState } from './cartStore'
import { STORE_TEXT } from './listingStore'
import { VIEWPORTS, among, drawn, faultsOnceChanged, goInside, live, mainOf, openDrawn, openLive, placeLetGo, shiftsOf, watchedVisitor, wordsOf } from './sectionsBelow'
import type { Viewport } from './sectionsBelow'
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
/** The stores whose Django has ended the shopper's sign-in: their token ran out, or the password was changed elsewhere. */
const signInsEnded = new Set<string>()
beforeAll(async () => {
  storefront = await startStorefront({ upstream: (req, res, url) => {
    if (url.pathname === '/api/v1/cart' && req.headers.authorization && signInsEnded.has(String(req.headers['x-forwarded-host']))) {
      return sendJson(res, { detail: 'Invalid token.' }, 401)
    }
    cartStoreUpstream(req, res, url)
  } })
})
afterAll(async () => {
  await storefront?.stop()
})

async function visitorOf(design: Design, word: string | undefined, state: CartState, viewport: Viewport = 'desktop') {
  // The end of the summary settles as any page comes alive.
  const visitor = await watchedVisitor(storefront, viewport, 'a[href="/checkout"], [data-testid="delivery-and-payment"]')
  const address = storefront.url(design, '/cart', word)
  await holdCart(visitor, address, state)
  return { visitor, address }
}

/** The summary's button; the phone's bar has one of its own. */
const CHECKOUT = 'a[href="/checkout"]:not([data-dock] a)'
const NONE_NOW = 'Δεν είναι διαθέσιμο αυτή τη στιγμή'

/** Answers the browser's own reads of the cart, apart from what the server is told, and counts them. */
async function browserReads(visitor: BrowserContext, state: CartState) {
  const reads = { state, answered: 0 }
  await visitor.route('**/api/cart', async (route) => {
    await route.fulfill({ json: CARTS[reads.state] })
    reads.answered++
  })
  return reads
}

/** The navigation a test began and left on its way. */
interface Entering { entering: Promise<unknown> }

/** The checkout opened, and stays. */
async function inTheCheckout(page: Page) {
  await page.waitForURL(url => url.pathname === '/checkout')
  await page.locator('#main-content input[autocomplete="email"]').waitFor()
  await atRest(page)
  expect(new URL(page.url()).pathname).toBe('/checkout')
}

/** Opens the page and waits for the cart it reads once it is live: what a test then puts in the store stays. */
async function openRead(visitor: BrowserContext, address: string) {
  const read = visitor.waitForEvent('response', answer => new URL(answer.url()).pathname === '/api/cart')
  const page = await openLive(visitor, address)
  await (await read).finished()
  await drawn(page)
  return page
}

const FAULTS = faultsOnceChanged('app.$pinia.state.value.cart.cart.items.length < 2')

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

  it.each(['desktop', 'phone'] as const)('says of a product that was deleted that it is not sold, offers no more of it, and names it beside the one with none left, on a %s', async (viewport) => {
    const { visitor, address } = await visitorOf(design, undefined, 'notSold', viewport)
    const page = await openLive(visitor, address)
    const main = page.locator('#main-content')
    expect(await main.getByText('Δεν πωλείται πια', { exact: true }).count()).toBe(1)
    expect(await main.getByText('Δεν πωλείται πια: Προϊόν 1', { exact: true }).isVisible()).toBe(true)
    expect(await main.getByText(`${NONE_NOW}: Προϊόν 2`, { exact: true }).isVisible()).toBe(true)
    // Nothing but its removal helps a line that can have none.
    const stepper = (name: string) => main.getByRole('group').filter({ has: page.getByRole('spinbutton', { name: `Ποσότητα: ${name}` }) })
    expect(await Promise.all(['Προϊόν 1', 'Προϊόν 2', 'Προϊόν 3'].map(name => stepper(name).getByRole('button', { name: 'Αύξηση' }).isEnabled()))).toEqual([false, false, true])
    expect(await page.locator('a[href="/checkout"]').count()).toBe(0)
    // The summary beside the lines leads to nothing either: the checkout itself comes back here.
    await page.goto(address.replace('/cart', '/checkout'))
    await page.waitForURL(url => url.pathname === '/cart')
    await visitor.close()
  }, 30000)

  it('takes a shopper whose own unpaid order holds the last units to the checkout, and leaves them there', async () => {
    const { visitor, address } = await visitorOf(design, undefined, 'ownOrder')
    const page = await openLive(visitor, address)
    expect(await page.locator('#main-content').getByText(/Δεν είναι διαθέσιμο|Διόρθωσε/).count()).toBe(0)

    await page.locator(CHECKOUT).click()

    await inTheCheckout(page)
    await visitor.close()
  }, 30000)

  // Units another cart holds come back by themselves, within minutes.
  it('finds on the next visit that a hold has ended, and takes the cart to the checkout, with no page loaded again', async () => {
    const { visitor, address } = await visitorOf(design, undefined, 'held')
    const reads = await browserReads(visitor, 'held')
    const page = await openLive(visitor, address)
    await page.locator('#main-content').getByText(NONE_NOW, { exact: true }).waitFor()
    expect(await page.locator(CHECKOUT).count()).toBe(0)
    await vi.waitFor(() => expect(reads.answered).toBe(1))

    await goInside(page, '/contact')
    await page.waitForURL(url => url.pathname === '/contact')
    reads.state = 'freed'
    await goInside(page, '/cart')

    await page.locator(CHECKOUT).waitFor()
    expect(await page.locator('#main-content').getByText(NONE_NOW).count()).toBe(0)
    await page.locator(CHECKOUT).click()
    await inTheCheckout(page)
    await visitor.close()
  }, 30000)

  it('has the checkout look again before it sends anyone back: it opens once the hold has ended, and not before', async () => {
    const { visitor, address } = await visitorOf(design, undefined, 'held')
    const reads = await browserReads(visitor, 'held')
    const page = await openLive(visitor, address.replace('/cart', '/contact'))
    await vi.waitFor(() => expect(reads.answered).toBe(1))
    await goInside(page, '/checkout')
    await page.waitForURL(url => url.pathname === '/cart')
    await page.locator('#main-content').getByText(NONE_NOW, { exact: true }).waitFor()
    await atRest(page)
    // The checkout's look, which serves the cart page too.
    expect(reads.answered).toBe(2)

    reads.state = 'freed'
    await goInside(page, '/checkout')

    await inTheCheckout(page)
    await visitor.close()
  }, 30000)

  it('has the cart page try again when the checkout could not read the cart that it turned back', async () => {
    const { visitor, address } = await visitorOf(design, undefined, 'held')
    const page = await openRead(visitor, address.replace('/cart', '/contact'))
    // The units are free again, which only the read after the lost one says.
    let reads = 0
    await visitor.route('**/api/cart', route => reads++ === 0 ? route.fulfill({ status: 403, json: {} }) : route.fulfill({ json: CARTS.freed }))

    await goInside(page, '/checkout')

    await page.locator(CHECKOUT).waitFor()
    await atRest(page)
    expect([reads, new URL(page.url()).pathname]).toEqual([2, '/cart'])
    await visitor.close()
  }, 30000)

  it('leaves a shopper on the page they chose while the checkout was still looking at their cart', async () => {
    const { visitor, address } = await visitorOf(design, undefined, 'held')
    const page = await openRead(visitor, address.replace('/cart', '/contact'))
    const { promise, resolve } = Promise.withResolvers<true>()
    await visitor.route('**/api/cart', async (route) => {
      await promise
      await route.fulfill({ json: CARTS.held })
    })
    const asked = page.waitForRequest('**/api/cart')
    await page.evaluate(() => {
      (window as unknown as Entering).entering = window.useNuxtApp!().$router.push('/checkout')
    })
    await asked
    await goInside(page, '/blog')
    await page.waitForURL(url => url.pathname === '/blog')

    resolve(true)
    // The way they gave up on has ended, wherever it led.
    await page.evaluate(async () => {
      await (window as unknown as Entering).entering
    })
    await atRest(page)
    expect(new URL(page.url()).pathname).toBe('/blog')
    await visitor.close()
  }, 30000)

  it('has nobody fill in a checkout for a cart that was emptied meanwhile', async () => {
    const { visitor, address } = await visitorOf(design, undefined, 'full')
    const reads = await browserReads(visitor, 'full')
    const page = await openRead(visitor, address)
    reads.state = 'empty'

    await page.locator(CHECKOUT).click()

    await page.locator('#main-content').getByText('Το καλάθι σου είναι άδειο').first().waitFor()
    await atRest(page)
    expect(new URL(page.url()).pathname).toBe('/cart')
    await visitor.close()
  }, 30000)

  // The cart is still theirs in Django: nobody may be told that it is empty.
  it.each([
    ['on the way to the checkout', (page: Page) => page.locator(CHECKOUT).click()],
    ['as the cart is opened again', async (page: Page) => {
      await goInside(page, '/contact')
      await goInside(page, '/cart')
    }],
  ] as const)('says that the sign-in ended, not that the cart is empty, to a shopper whose token Django takes no more, %s', async (when, look) => {
    const word = when === 'on the way to the checkout' ? 'ended-checkout' : 'ended-cart'
    const { visitor, address } = await visitorOf(design, word, 'full')
    await signIn(visitor, address)
    const page = await openRead(visitor, address)
    const said: string[] = []
    await page.exposeFunction('noteWords', (words: string) => said.push(words))
    await page.evaluate(() => new MutationObserver(() => (window as unknown as { noteWords: (words: string) => void }).noteWords(document.body.innerText)).observe(document.body, { childList: true, subtree: true, characterData: true }))
    signInsEnded.add(new URL(address).hostname)

    await look(page)

    await page.getByText('Η συνεδρία έληξε', { exact: true }).first().waitFor()
    await page.waitForURL(url => url.pathname === '/')
    await atRest(page)
    expect(said.filter(words => words.includes('Το καλάθι σου είναι άδειο'))).toEqual([])
    expect(await page.evaluate(() => window.useNuxtApp!().payload.state['$snuxt-session']?.user ?? null)).toBeNull()
    await visitor.close()
  }, 30000)

  // The provider's page loads the checkout anew, so it is the server that turns them back.
  it.each(['held', 'empty'] as const)('says that the payment was canceled to a shopper who comes back with a cart the checkout does not take: %s', async (state) => {
    const { visitor, address } = await visitorOf(design, undefined, state)
    const page = await openLive(visitor, address.replace('/cart', '/checkout?canceled=true'))
    await page.getByText('Η πληρωμή ακυρώθηκε', { exact: true }).first().waitFor()
    await atRest(page)
    expect(new URL(page.url()).href).toBe(address)
    await visitor.close()
  }, 30000)

  // The browser's first read comes seconds after the server's.
  it.each([['held', 'freed'], ['freed', 'held']] as const)('has buttons that say and do the same when the server found the cart %s and the browser finds it %s', async (server, browser) => {
    const { visitor, address } = await visitorOf(design, undefined, server)
    await browserReads(visitor, browser)
    const page = await openRead(visitor, address)
    const main = page.locator('#main-content')
    const open = browser === 'freed'
    // Never the phone's bar: it is drawn in the browser alone.
    const summary = main.locator('a, button').filter({ hasText: /Διόρθωσε τα προβλήματα|Ολοκλήρωση παραγγελίας/i }).filter({ visible: true }).first()
    await main.getByText(NONE_NOW, { exact: true }).waitFor({ state: open ? 'detached' : 'attached' })
    const found = {
      asksForAChange: (await summary.innerText()).includes('Διόρθωσε τα προβλήματα'),
      leadsOn: await summary.getAttribute('href') === '/checkout' && await summary.getAttribute('aria-disabled') !== 'true',
      canChange: await main.getByRole('group').getByRole('button', { name: 'Αύξηση' }).isEnabled(),
    }
    expect(found).toEqual({ asksForAChange: !open, leadsOn: open, canChange: open })
    await visitor.close()
  }, 30000)

  it('leaves the total its room in the phone\'s bar, whose button has more words when the cart needs a change', async () => {
    const { visitor, address } = await visitorOf(design, undefined, 'notSold', 'phone')
    const page = await openLive(visitor, address)
    await page.setViewportSize({ width: 320, height: 700 })
    await drawn(page)
    const bar = page.locator('[data-dock="bar"]')
    const [total, button] = await Promise.all([bar.getByText('248,00'), bar.getByText('Διόρθωσε τα προβλήματα')]
      .map(part => part.evaluate(element => ({ ...element.getBoundingClientRect().toJSON(), cut: element.scrollWidth > element.clientWidth }))))
    expect({ apart: total.right <= button.left, within: button.right <= 320, cut: button.cut }).toEqual({ apart: true, within: true, cut: false })
    await visitor.close()
  }, 30000)

  it.each(CART_PAGES)('is there once and first, with the way to the checkout, as saved: %s', async (word) => {
    const { visitor, address } = await visitorOf(design, word, 'full')
    const page = await openLive(visitor, address)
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

  it.each(Object.keys(VIEWPORTS) as Viewport[])('has the store\'s sections with nothing moving when they come, on a %s', async (viewport) => {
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
    const read = page.waitForResponse(answer => new URL(answer.url()).pathname === '/api/cart')
    await page.goto(address)
    await live(page)
    await (await read).finished()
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
    const page = await openLive(visitor, address)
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
    await goInside(inside, '/cart')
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
      await goInside(inside, '/cart')
      await inside.locator('[data-dock="bar"] a[href="/checkout"]').waitFor()
      const page = await openLive(visitor, address)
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
    const page = await openRead(visitor, address)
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
    const page = await openLive(visitor, address)
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    expect(await page.locator(`#main-content ${CHECKOUT}`).count()).toBe(1)
    expect(among(await wordsOf(page), [WORDS.below, WORDS.last])).toEqual([WORDS.below, WORDS.last])
    await visitor.close()
  }, 30000)

  it('counts the suggested products as shown once the visitor has scrolled to them', async () => {
    const { visitor, address } = await visitorOf(design, 'long', 'full', 'phone')
    const counted: string[] = []
    visitor.on('request', request => request.url().endsWith('/api/analytics/recommendation-event') && counted.push(request.postData()!))
    const page = await openLive(visitor, address)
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
      const page = await openLive(visitor, address.replace('/cart', '/contact'))
      await goInside(page, '/cart')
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
