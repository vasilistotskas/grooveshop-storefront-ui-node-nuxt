import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { signIn } from './accountStore'
import { CHECKOUT_COOKIE, ORDERS, PRODUCTS, PURCHASE_EVENT, buttonOf, checkoutStoreUpstream, holdOrder, throughDelivery, throughDetails, throughPayment } from './checkoutStore'
import { ALLOWS_ADS, ALLOWS_NOTHING, PIXELS, decide, heardBy } from './pixels'
import { FRAMED_SAVED, PLACE, WORDS, framedFaults, framedHtml, framedStore } from './framedStore'
import { VIEWPORTS, among, drawn, faultsOnceChanged, goInside, live, openDrawn, openLive, placeLetGo, shiftsOf, watchedVisitor, widthOf, wordsOf } from './sectionsBelow'
import type { Viewport } from './sectionsBelow'
import { DESIGNS } from './store'
import type { Design } from './store'
import { chunkOf, startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * The checkout and the order confirmation as two templates of the page builder,
 * on the production build. Whatever a store saved, and however it fails, the
 * order goes through by the button of every step, with everything the law asks
 * to be beside it there and above the store's sections, and the withdrawal and
 * the cookie settings last on the page.
 */
const { upstream, letGo } = framedStore(['checkout', 'checkout-success'], (req, res, url) => {
  // A store with services a visitor chooses about: its pages offer the cookie settings.
  if (url.pathname.endsWith('/tenant/resolve')) {
    const { end } = res
    res.end = ((body: string) => end.call(res, JSON.stringify({ ...JSON.parse(body) as object, ...PIXELS }), 'utf8')) as typeof res.end
  }
  return checkoutStoreUpstream(req, res, url)
})
let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({ upstream })
})
afterAll(async () => {
  await storefront?.stop()
})

const CHECKOUT = '/checkout'
const CONFIRMATION = '/checkout/success'
const BANNER = 'components/PageSection/CtaBanner.vue'
const WITHDRAWAL = 'Υπαναχώρηση από τη σύμβαση εδώ'

/** What the law asks to be on each step (2011/83/EU art. 6, 8(2) and 8(3); ν. 3471/2006 art. 11(3)), as it is found in the page. */
const EVERY_STEP = (page: Page) => [...PRODUCTS.map(name => page.getByText(name)), page.getByText('Σύνολο', { exact: true })]
const LAW = {
  details: (page: Page) => [
    page.getByTestId('delivery-and-payment').getByText('Χώρες παράδοσης: Ελλάδα.'),
    page.getByTestId('delivery-and-payment').getByText(/^Τρόποι πληρωμής: Αντικαταβολή,/),
    page.getByRole('checkbox', { name: /^Δεν θέλω email/ }),
  ],
  delivery: (page: Page) => [page.getByText('3,00 €', { exact: true })],
  payment: (page: Page) => [
    page.getByText('3,00 €', { exact: true }),
    page.getByText('63,00 €', { exact: true }),
    page.getByRole('checkbox', { name: /^Θέλω να λαμβάνω/ }),
    page.getByTestId('legal-guarantee-reminder'),
    page.getByRole('link', { name: 'Όρους χρήσης' }),
    page.getByRole('link', { name: 'Πολιτική απορρήτου' }),
    page.getByText('Έχετε δικαίωμα υπαναχώρησης'),
  ],
} as const
type Step = keyof typeof LAW

/** Everything of a step is on the screen, above the store's sections, and the page's last line after them. */
async function expectLawful(page: Page, step: Step, sections: readonly string[]) {
  const bottomOf = async (part: ReturnType<Page['locator']>) => {
    const box = await part.boundingBox()
    return box!.y + box!.height
  }
  const main = page.locator('#main-content')
  await buttonOf(page, step).waitFor()
  const parts = [...EVERY_STEP(page), ...LAW[step](page), buttonOf(page, step)]
  await Promise.all(parts.map(part => part.filter({ visible: true }).first().waitFor()))
  const working = Math.max(...await Promise.all(parts.map(part => bottomOf(part.filter({ visible: true }).first()))))
  const tops = await Promise.all(sections.map(async words => (await main.getByText(words, { exact: true }).boundingBox())!.y))
  const foot = await Promise.all([main.getByRole('link', { name: WITHDRAWAL }), main.getByRole('button', { name: 'Ρυθμίσεις cookies' })].map(async part => (await part.boundingBox())!.y))
  expect([step, tops.every(top => top > working), foot.every(top => top > Math.max(working, ...tops))]).toEqual([step, true, true])
}

/** A guest with a cart at the store `word`, and the orders their pages send. */
async function buyerOf(design: Design, word: string | undefined, options = {}) {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: VIEWPORTS.desktop, reducedMotion: 'reduce', ...options })
  const at = (path: string) => storefront.url(design, path, word)
  await decide(visitor, design, word, ALLOWS_NOTHING)
  await holdOrder(visitor, at('/'))
  // A product's page is not read ahead: the store does not stock them.
  await visitor.route('**/products/**', route => route.abort())
  const orders: string[] = []
  visitor.on('request', request => request.method() === 'POST' && new URL(request.url()).pathname === '/api/orders' && orders.push(request.postData()!))
  return { visitor, at, orders }
}
const confirmed = async (page: Page, { id }: (typeof ORDERS)[keyof typeof ORDERS] = ORDERS.placed) => {
  await page.waitForURL(url => url.pathname === CONFIRMATION)
  await page.locator('#main-content').getByText(`#${id}`).waitFor()
}

/** From the open checkout to the order's confirmation, by the button of each step, with what the law asks for on every one of them. */
async function order(page: Page, sections: readonly string[], atPayment: () => Promise<unknown> = async () => {}) {
  await expectLawful(page, 'details', sections)
  await throughDetails(page)
  await expectLawful(page, 'delivery', sections)
  await throughDelivery(page)
  await page.getByRole('radio', { name: /Αντικαταβολή/ }).click()
  await atPayment()
  await expectLawful(page, 'payment', sections)
  await throughPayment(page)
  await confirmed(page)
}

/** The sections each saved page leaves on the screen, by its word. */
const DRAWS: Record<string, readonly string[]> = {
  faulty: [WORDS.below, WORDS.last],
  everything: [WORDS.last],
  short: [WORDS.last],
}
const STORE_TEXT_OF = (word: string): readonly string[] => DRAWS[word] ?? (['never', 'unreadable', 'empty', 'asis'].includes(word) || word.startsWith('slow-') ? [] : ['Ενότητα του καταστήματος'])
/** The last one fails once the shopper has reached the payment. */
const FAULTS = faultsOnceChanged('app.$router.currentRoute.value.query.at === "payment"')
const AT_PAYMENT = FAULTS.at(-1)![0]

describe.concurrent.each(DESIGNS)('an order in the design %s', (design) => {
  it.each([...FRAMED_SAVED, 'slow-order', 'everything'])('goes through by the button of every step, with all the law asks, whatever the store saved: %s', async (word) => {
    const { visitor, at, orders } = await buyerOf(design, word)
    const page = await openLive(visitor, at(CHECKOUT))
    const sections = STORE_TEXT_OF(word)
    if (sections.length) await page.getByText(sections.at(-1)!, { exact: true }).waitFor({ state: 'attached' })
    // A hero, or another page's part, is no section of a private page.
    expect((await wordsOf(page)).includes('Τίτλος του καταστήματος')).toBe(false)
    await order(page, sections)
    expect(orders).toHaveLength(1)
    if (word === 'slow-order') letGo(design, word)
    await visitor.close()
  }, 60000)

  it.each(FAULTS)('goes through, with the sections beside it, when one throws %s', async (when, setup) => {
    const { visitor, at, orders } = await buyerOf(design, 'faulty')
    await visitor.route(`**${chunkOf(BANNER)}`, route => route.fulfill({ contentType: 'text/javascript', body: `export default { setup() { ${setup} } }` }))
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    const report = () => page.waitForResponse(answer => answer.url().endsWith('/api/_evlog/ingest') && Boolean(answer.request().postData()?.includes('a fault in a section')))
    const reported = report()
    await page.goto(at(CHECKOUT))
    await live(page)
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    await order(page, DRAWS.faulty!, async () => {
      await page.evaluate(() => window.useNuxtApp!().$router.replace({ query: { at: 'payment' } }))
      await reported
      await drawn(page)
    })
    expect(orders).toHaveLength(1)
    // The confirmation holds the same section: the order is there without it, as it comes and when it is read again.
    const again = when !== AT_PAYMENT && report()
    for (const read of [async () => {}, () => page.reload()]) {
      await read()
      await confirmed(page)
      await page.getByText(WORDS.last).waitFor({ state: 'attached' })
      expect(among(await wordsOf(page), Object.values(WORDS))).toEqual(DRAWS.faulty)
    }
    await again
    await visitor.close()
  }, 60000)

  it('goes through on the scripts of a checkout no store saved alone, from a link of the cart', async () => {
    const walk = async ({ visitor, at }: Awaited<ReturnType<typeof buyerOf>>) => {
      const page = await openLive(visitor, at('/cart'))
      await goInside(page, CHECKOUT)
      await page.waitForURL(`**${CHECKOUT}`)
      await order(page, [])
    }
    const unsaved = await buyerOf(design, undefined)
    const own = new Set<string>()
    unsaved.visitor.on('request', request => own.add(new URL(request.url()).pathname))
    await walk(unsaved)
    await unsaved.visitor.close()

    const saved = await buyerOf(design, 'long')
    await saved.visitor.route(url => url.pathname.endsWith('.js') && !own.has(url.pathname), () => {})
    await walk(saved)
    expect(saved.orders).toHaveLength(1)
    await saved.visitor.close()
  }, 60000)

  it('goes through from a link when the browser is told that the store has no such page', async () => {
    const { visitor, at, orders } = await buyerOf(design, 'short')
    await visitor.route('**/api/builder/pages/**', route => route.fulfill({ json: { page: null } }))
    const page = await openLive(visitor, at('/cart'))
    await goInside(page, CHECKOUT)
    await page.waitForURL(`**${CHECKOUT}`)
    await order(page, [])
    expect([orders.length, await page.getByText(WORDS.last).count()]).toEqual([1, 0])
    await visitor.close()
  }, 60000)

  it('goes through for a signed-in shopper with a saved address', async () => {
    const { visitor, at, orders } = await buyerOf(design, 'short')
    await signIn(visitor, at('/'))
    const page = await openLive(visitor, at(CHECKOUT))
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    await expectLawful(page, 'details', [WORDS.last])
    await buttonOf(page, 'details').click()
    await expectLawful(page, 'delivery', [WORDS.last])
    await buttonOf(page, 'delivery').click()
    await throughPayment(page)
    await confirmed(page)
    expect(orders).toHaveLength(1)
    await visitor.close()
  }, 60000)

  it('to be paid online goes to its payment with the sections and the last line where they were, and back to its confirmation', async () => {
    const { visitor, at, orders } = await buyerOf(design, 'short')
    const { promise, resolve } = Promise.withResolvers<true>()
    await visitor.route('**/api/orders/*/create-checkout-session*', async (route) => {
      await promise
      await route.continue()
    })
    const page = await openLive(visitor, at(CHECKOUT))
    await throughDetails(page)
    await throughDelivery(page)
    await throughPayment(page, 'online')
    const total = page.locator('#main-content').getByText(/63\s+EUR/)
    await total.waitFor()
    const [paid, section, withdrawal] = await Promise.all([total, page.getByText(WORDS.last), page.locator('#main-content').getByRole('link', { name: WITHDRAWAL })].map(async part => (await part.boundingBox())!.y))
    expect([orders.length, paid! < section!, section! < withdrawal!]).toEqual([1, true, true])
    resolve(true)
    await confirmed(page, ORDERS.paid)
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    await visitor.close()
  }, 60000)

  it('goes through after a payment that was refused, which is said', async () => {
    const { visitor, at, orders } = await buyerOf(design, 'short')
    const page = await openLive(visitor, at(`${CHECKOUT}?error=declined`))
    await page.getByText('Σφάλμα πληρωμής').first().waitFor()
    await order(page, [WORDS.last])
    expect(orders).toHaveLength(1)
    await visitor.close()
  }, 60000)

  it('is refused for a legal text that changed with that text beside the button, above the sections', async () => {
    const { visitor, at, orders } = await buyerOf(design, 'short')
    const page = await openLive(visitor, at(CHECKOUT))
    await throughDetails(page)
    await throughDelivery(page)
    await page.route('**/api/orders', route => route.fulfill({ status: 409, json: { detail: 'Changed.', code: 'legal_document_changed', error: { type: 'invalid_order_data', documents: ['terms'] } } }), { times: 1 })
    await throughPayment(page)
    const changed = page.getByTestId('checkout-legal-changed')
    await changed.getByRole('link').waitFor()
    expect((await changed.boundingBox())!.y).toBeLessThan((await page.getByText(WORDS.last).boundingBox())!.y)
    await expectLawful(page, 'payment', [WORDS.last])
    await throughPayment(page)
    await confirmed(page)
    expect(orders).toHaveLength(2)
    await visitor.close()
  }, 60000)
})

describe.concurrent.each(DESIGNS)('the checkout in the design %s', (design) => {
  const htmlOf = (path: string, word?: string) => framedHtml(storefront, design, path, CHECKOUT_COOKIE, word)

  it.each([CHECKOUT, CONFIRMATION])('that no store saved is the design\'s own at %s, and the same when its document cannot be read or is late', async (path) => {
    const own = (await htmlOf(path)).main
    expect(own).toContain(path === CHECKOUT ? '<form' : 'min-h-[60vh]')
    expect(own).not.toContain('h-lvh')
    expect((await htmlOf(path, 'unreadable')).main).toBe(own)
    const late = `slow-${path.length}`
    expect((await htmlOf(path, late)).main).toBe(own)
    letGo(design, late)
  }, 30000)

  it.each([CHECKOUT, CONFIRMATION])('is as it is at %s, with the place of the store\'s sections after the page and before its last line, in no cache and out of every search engine', async (path) => {
    const [saved, own] = await Promise.all(['short', undefined].map(word => htmlOf(path, word)))
    expect([saved!.statusCode, saved!.main.match(PLACE)?.length, saved!.cached]).toEqual([200, 1, 'private, no-store'])
    expect(saved!.body).toMatch(/<meta name="robots" content="[^"]*noindex/)
    expect(saved!.main.replace(PLACE, '<!---->')).toBe(own!.main)
    const after = saved!.main.slice(saved!.main.search(PLACE))
    expect([after.includes('href="/withdrawal"'), after.includes('<form')]).toEqual([path === CHECKOUT, false])
  }, 30000)

  it.each(Object.keys(VIEWPORTS) as Viewport[])('has the store\'s sections with nothing moving when they come, on a %s', async (viewport) => {
    // The page's own parts settle as it comes alive; the sections and the last line tell what those move.
    const visitor = await watchedVisitor(storefront, viewport, '#main-content :is(form, h1, [data-testid], [class*="sticky"], nav, ol)')
    for (const word of ['long', 'short']) {
      const address = storefront.url(design, CHECKOUT, word)
      await decide(visitor, design, word, ALLOWS_NOTHING)
      await holdOrder(visitor, address)
      const page = await openDrawn(visitor, address)
      await page.getByText(WORDS.last).waitFor({ state: 'attached' })
      expect(await shiftsOf(page)).toEqual([])
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      await placeLetGo(page)
      expect(await shiftsOf(page)).toEqual([])
      expect(among(await wordsOf(page), [WORDS.below, WORDS.last])).toEqual(word === 'long' ? [WORDS.below, WORDS.last] : [WORDS.last])
      await page.close()
    }
    await visitor.close()
  }, 60000)

  it('is no wider than a phone, whatever a store\'s text holds, nor is the confirmation', async () => {
    const { visitor, at } = await buyerOf(design, 'wide', { viewport: VIEWPORTS.phone })
    const page = await openLive(visitor, at(CHECKOUT))
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    expect(await widthOf(page)).toEqual({ over: 0, tables: 1 })
    await page.goto(at(`${CONFIRMATION}/${ORDERS.placed.uuid}`))
    await confirmed(page)
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    expect(await widthOf(page)).toEqual({ over: 0, tables: 1 })
    await visitor.close()
  }, 30000)

  it('puts the shopper where it always did: on the first mistake, and at the start of each step', async () => {
    /** Where the focus is and what is said, after a press on an empty step, and where the next one opens. */
    const walk = async (word: string | undefined) => {
      const { visitor, at } = await buyerOf(design, word, { viewport: VIEWPORTS.phone })
      const page = await openLive(visitor, at(CHECKOUT))
      if (word) await page.getByText(WORDS.last).waitFor({ state: 'attached' })
      await buttonOf(page, 'details').click()
      await page.locator('[aria-invalid=true]').first().waitFor()
      await drawn(page)
      const mistakes = await page.evaluate(() => ({
        focused: (document.activeElement as HTMLInputElement).autocomplete,
        said: [...document.querySelectorAll('#main-content [role=alert], #main-content [id$=-error]')].map(node => node.textContent!.trim()),
      }))
      await throughDetails(page)
      await vi.waitFor(async () => expect(await page.evaluate(() => window.scrollY)).toBe(0), { timeout: 5000 })
      const opened = await page.evaluate(() => document.activeElement?.closest('[aria-current]')?.textContent?.trim())
      await visitor.close()
      return { ...mistakes, opened }
    }
    const own = await walk(undefined)
    expect([Boolean(own.focused), own.said.length > 0, Boolean(own.opened)]).toEqual([true, true, true])
    expect(await walk('long')).toEqual(own)
  }, 60000)
})

describe.concurrent.each(DESIGNS)('the order confirmation in the design %s', (design) => {
  it('has the order first, the sections once it is there and never before, and the way to withdraw', async () => {
    const { visitor, at } = await buyerOf(design, 'long')
    // The browser has the sections' scripts by then: nothing but the order holds them back.
    const earlier = await openLive(visitor, at(`${CONFIRMATION}/${ORDERS.placed.uuid}`))
    await earlier.getByText(WORDS.last).waitFor({ state: 'attached' })
    await earlier.close()
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    const { promise, resolve } = Promise.withResolvers<true>()
    await page.route('**/api/orders/uuid/**', async (route) => {
      await promise
      await route.continue()
    })
    const asked = page.waitForRequest('**/api/orders/uuid/**')
    await page.goto(at(`${CONFIRMATION}/${ORDERS.placed.uuid}`))
    await asked
    await drawn(page)
    expect(await page.locator('#main-content').getByText(WORDS.below).count()).toBe(0)
    resolve(true)
    await confirmed(page)
    const main = page.locator('#main-content')
    await main.getByText(WORDS.last).waitFor({ state: 'attached' })
    const [number, total, first] = await Promise.all([main.getByText(`#${ORDERS.placed.id}`), main.getByText('63,00 €').first(), main.getByText(WORDS.below)].map(async part => (await part.boundingBox())!.y))
    expect([number! < first!, total! < first!, await page.locator('h1').count()]).toEqual([true, true, 1])
    expect(among(await wordsOf(page), [WORDS.below, WORDS.last])).toEqual([WORDS.below, WORDS.last])
    // The footer's, which no document reaches.
    expect(await page.locator('footer').getByRole('link', { name: WITHDRAWAL }).filter({ visible: true }).count()).toBe(1)
    await visitor.close()
  }, 30000)

  it('is no page without an order in the tab, sections or not', async () => {
    const { visitor, at } = await buyerOf(design, 'short')
    const page = await visitor.newPage()
    await page.goto(at(CONFIRMATION))
    await page.getByText('404').first().waitFor()
    expect(await page.getByText(WORDS.last).count()).toBe(0)
    await visitor.close()
  }, 30000)

  it('tells nobody the key in the address a payment comes back to, and reports the purchase once', async () => {
    const { visitor, at } = await buyerOf(design, 'everything')
    await decide(visitor, design, 'everything', ALLOWS_ADS)
    const { events: purchases } = await heardBy(visitor, ['Purchase', 'CompletePayment'])
    const { uuid } = ORDERS.paid
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    const sent: { url: URL, referer: Promise<string>, body: string }[] = []
    page.on('request', request => sent.push({ url: new URL(request.url()), referer: request.allHeaders().then(headers => headers.referer ?? ''), body: request.postData() ?? '' }))
    await page.goto(at(`${CONFIRMATION}/${uuid}?s=1234567890123456`))
    await confirmed(page, ORDERS.paid)
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    await vi.waitFor(() => expect(purchases.toSorted()).toEqual([['Meta', PURCHASE_EVENT], ['TikTok']]), { timeout: 10000 })

    const keyed = sent.filter(({ url, body }) => (url.href + body).includes(uuid)).map(({ url }) => url)
    expect(new Set(keyed.map(url => url.hostname))).toEqual(new Set([new URL(at('/')).hostname]))
    expect(new Set(keyed.map(url => url.pathname))).toEqual(new Set([`${CONFIRMATION}/${uuid}`, `/api/orders/uuid/${uuid}`]))
    const referers = await Promise.all(sent.map(({ referer }) => referer))
    expect(referers.filter(referer => !['', at('/')].includes(referer))).toEqual([])

    // Read again, it counts nothing twice.
    await page.reload()
    await confirmed(page, ORDERS.paid)
    await page.waitForLoadState('networkidle')
    expect(purchases).toHaveLength(2)
    await visitor.close()
  }, 40000)
})

it('no page was answered wrongly, and each section that threw was reported', async () => {
  // Once from the checkout to the confirmation, and once as that is read again, where the one of the payment never comes.
  const thrown = DESIGNS.length * (FAULTS.length + FAULTS.length - 1)
  await vi.waitFor(() => expect(framedFaults().thrown).toHaveLength(thrown))
  expect(framedFaults().others).toEqual([])
})
