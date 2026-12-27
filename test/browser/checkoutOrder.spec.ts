import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { signIn } from './accountStore'
import { atRest } from './atRest'
import { CHECKOUT, CONFIRMATION, ORDERS, PRODUCTS, WITHDRAWAL, buttonOf, buyerOf, checkoutPagesStore, confirmed, throughDelivery, throughDetails, throughPayment } from './checkoutStore'
import { makeCart } from '../fixtures/cart'
import { sendJson } from '../helpers/e2e'
import { FRAMED_SAVED, WORDS, framedFaults } from './framedStore'
import { among, drawn, faultsOnceChanged, goInside, live, openLive, wordsOf } from './sectionsBelow'
import { DESIGNS } from './store'
import { chunkOf, startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * An order through the checkout as a template of the page builder, on the
 * production build. Whatever a store saved, and however it fails, the order goes
 * through by the button of every step, with everything the law asks to be beside
 * it there and above the store's sections, and the withdrawal, the cookie
 * settings and who sells last on the page.
 */
const { upstream, letGo } = checkoutPagesStore()
/** By store: how many reads of the cart Django still answers at once, what it waits for with the rest, and how many wait. */
const lateCarts = new Map<string, { atOnce: number, until: Promise<unknown>, waiting: number }>()
/** The stores whose cart another tab has emptied by now. */
const emptied = new Set<string>()
let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({ upstream: async (req, res, url) => {
    if (req.method === 'GET' && url.pathname === '/api/v1/cart' && emptied.has(String(req.headers['x-forwarded-host']))) return sendJson(res, makeCart({ items: [] }))
    const late = req.method === 'GET' && url.pathname === '/api/v1/cart' ? lateCarts.get(String(req.headers['x-forwarded-host'])) : undefined
    if (!late || late.atOnce-- > 0) return upstream(req, res, url)
    late.waiting++
    await late.until
    await upstream(req, res, url)
    late.waiting--
  } })
})
afterAll(async () => {
  await storefront?.stop()
})

const BANNER = 'components/PageSection/CtaBanner.vue'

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
  const foot = await Promise.all([main.getByRole('link', { name: WITHDRAWAL }), main.getByRole('button', { name: 'Ρυθμίσεις cookies' }), main.locator('address').getByText(/^ΓΕΜΗ:? 123456789000$/)].map(async part => (await part.boundingBox())!.y))
  expect([step, tops.every(top => top > working), foot.every(top => top > Math.max(working, ...tops))]).toEqual([step, true, true])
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
  await vi.waitFor(async () => expect(await page.title()).toContain('Η παραγγελία καταχωρήθηκε'))
}

/** The store whose document is late. */
const LATE = 'slow-order'
/** The sections each saved page leaves on the screen, by its word. */
const DRAWS: Record<string, readonly string[]> = {
  faulty: [WORDS.below, WORDS.last],
  everything: [WORDS.last],
  acting: [WORDS.last],
  short: [WORDS.last],
}
const STORE_TEXT_OF = (word: string): readonly string[] => DRAWS[word] ?? (['never', 'unreadable', 'empty', 'asis'].includes(word) || word.startsWith('slow-') ? [] : ['Ενότητα του καταστήματος'])
/** The last one fails once the shopper has reached the payment. */
const FAULTS = faultsOnceChanged('app.$router.currentRoute.value.query.at === "payment"')
const AT_PAYMENT = FAULTS.at(-1)![0]

describe.concurrent.each(DESIGNS)('an order in the design %s', (design) => {
  it.each([...FRAMED_SAVED, LATE, 'everything'])('goes through by the button of every step, with all the law asks, whatever the store saved: %s', async (word) => {
    const { visitor, at, orders } = await buyerOf(storefront, design, word)
    const page = await openLive(visitor, at(CHECKOUT))
    // The page did not wait for its document; one that comes now changes nothing in the order.
    if (word === LATE) letGo(design, word)
    const sections = STORE_TEXT_OF(word)
    if (sections.length) await page.getByText(sections.at(-1)!, { exact: true }).waitFor({ state: 'attached' })
    // A hero, or another page's part, is no section of a private page.
    expect((await wordsOf(page)).includes('Τίτλος του καταστήματος')).toBe(false)
    await order(page, sections)
    expect(orders).toHaveLength(1)
    await visitor.close()
  }, 60000)

  // A cart that changes under an order would have it placed twice, or lose what was added.
  it('goes through with no button of a section that changes the cart, and the same buttons on its confirmation start the next cart', async () => {
    const { visitor, at, orders } = await buyerOf(storefront, design, 'acting')
    const page = await openLive(visitor, at(CHECKOUT))
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    const acting = page.locator('#main-content').getByRole('button', { name: /: Προϊόν 2$/ })
    const seen: number[] = []
    const count = async () => {
      seen.push(await acting.count())
    }
    await count()
    await throughDetails(page)
    await count()
    await throughDelivery(page)
    await count()

    // Back from the provider's page, the confirmation lets the ordered cart go: an add pressed before it has waits for that.
    const { promise, resolve } = Promise.withResolvers<true>()
    const changes: string[] = []
    page.on('request', request => request.method() !== 'GET' && /\/api\/cart\/(?:items|clear-session)/.test(request.url()) && changes.push(new URL(request.url()).pathname))
    await page.route('**/api/cart/clear-session', async (route) => {
      await promise
      await route.continue()
    })
    await throughPayment(page, 'online')
    await confirmed(page, ORDERS.paid)
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    expect([orders.length, seen]).toEqual([1, [0, 0, 0]])
    // The band's own, its extra one, the picture's and the two beside it, for the cart and for the favourites.
    expect(await acting.count()).toBe(10)
    const before = changes.length
    expect(before).toBe(1)
    await acting.first().click()
    await page.getByText('Προσθήκη στο καλάθι…').first().waitFor()
    expect(changes.slice(before)).toEqual([])

    const added = page.waitForResponse(answer => answer.url().endsWith('/api/cart/items'))
    resolve(true)
    await added
    await vi.waitFor(async () => expect(await page.evaluate(() => {
      const { cart } = window.useNuxtApp!().$pinia.state.value.cart as { cart: { items: { quantity: number, product: { id: number } }[] } | null }
      return cart?.items.map(({ quantity, product }) => [product.id, quantity])
    })).toEqual([[2, 1]]), { timeout: 5000 })
    await visitor.close()
  }, 60000)

  // The provider's page is never reached: the shopper goes back to the form, and meanwhile another tab has paid or emptied the cart.
  it('leads back to the cart, not to a payment step without an order button, when they give up on paying and the cart is empty by now', async () => {
    const { visitor, at } = await buyerOf(storefront, design, 'gave-up')
    await visitor.route(url => url.pathname.endsWith('/create-checkout-session'), () => {})
    const page = await openLive(visitor, at(CHECKOUT))
    await throughDetails(page)
    await throughDelivery(page)
    await throughPayment(page, 'online')
    const back = page.getByRole('button', { name: 'Επιστροφή', exact: true })
    await back.waitFor()
    emptied.add(new URL(at('/')).hostname)

    await back.click()

    await page.locator('#main-content').getByText('Το καλάθι σου είναι άδειο').first().waitFor()
    await atRest(page)
    expect(new URL(page.url()).pathname).toBe('/cart')
    await visitor.close()
  }, 60000)

  describe('the ordered cart stays let go, though Django answers a read of it only once the session forgot it', () => {
    const BACK = `${CONFIRMATION}/${ORDERS.paid.uuid}?session_id=cs_test`
    /** A shopper in the store `word`, whose Django answers `atOnce` reads of the cart and holds the rest until the session has forgotten it. */
    async function shopperOf(word: string, atOnce: number) {
      const { visitor, at } = await buyerOf(storefront, design, word)
      const { promise, resolve } = Promise.withResolvers<true>()
      const late = { atOnce, until: promise, waiting: 0 }
      lateCarts.set(new URL(at('/')).hostname, late)
      const page = await visitor.newPage()
      page.setDefaultTimeout(15000)
      const forgot = page.waitForResponse('**/api/cart/clear-session')
      const namedCarts = async () => (await visitor.cookies()).filter(({ name }) => name === 'cart-id')
      /** The late answer names the cart in the cookie again, had anyone waited for it. */
      const expectNoCart = async () => {
        await (await forgot).finished()
        resolve(true)
        await vi.waitFor(() => expect(late.waiting).toBe(0))
        await confirmed(page, ORDERS.paid)
        await atRest(page)
        expect(await namedCarts()).toEqual([])
        await goInside(page, '/cart')
        await page.locator('#main-content').getByText('Το καλάθι σου είναι άδειο').first().waitFor()
        expect(await namedCarts()).toEqual([])
        await visitor.close()
      }
      return { page, at, late, expectNoCart }
    }

    it('the read of the page that brings them back from the payment, as it comes alive', async () => {
      const { page, at, expectNoCart } = await shopperOf('late-alive', 1)
      await page.goto(at(BACK))
      await expectNoCart()
    }, 60000)

    it('the read of the cart page they were on before', async () => {
      const { page, at, late, expectNoCart } = await shopperOf('late-cart', Infinity)
      const first = page.waitForResponse('**/api/cart')
      await page.goto(at('/contact'))
      await (await first).finished()
      late.atOnce = 0
      const asked = page.waitForRequest('**/api/cart')
      await goInside(page, '/cart')
      await asked
      await goInside(page, BACK)
      await expectNoCart()
    }, 60000)
  })

  it.each(FAULTS)('goes through, with the sections beside it, when one throws %s', async (when, setup) => {
    const { visitor, at, orders } = await buyerOf(storefront, design, 'faulty')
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
    const unsaved = await buyerOf(storefront, design, undefined)
    const own = new Set<string>()
    unsaved.visitor.on('request', request => own.add(new URL(request.url()).pathname))
    await walk(unsaved)
    await unsaved.visitor.close()

    const saved = await buyerOf(storefront, design, 'long')
    await saved.visitor.route(url => url.pathname.endsWith('.js') && !own.has(url.pathname), () => {})
    await walk(saved)
    expect(saved.orders).toHaveLength(1)
    await saved.visitor.close()
  }, 60000)

  it('goes through from a link when the browser is told that the store has no such page', async () => {
    const { visitor, at, orders } = await buyerOf(storefront, design, 'short')
    await visitor.route('**/api/builder/pages/**', route => route.fulfill({ json: { page: null } }))
    const page = await openLive(visitor, at('/cart'))
    await goInside(page, CHECKOUT)
    await page.waitForURL(`**${CHECKOUT}`)
    await order(page, [])
    expect([orders.length, await page.getByText(WORDS.last).count()]).toEqual([1, 0])
    await visitor.close()
  }, 60000)

  it('goes through for a signed-in shopper with a saved address', async () => {
    const { visitor, at, orders } = await buyerOf(storefront, design, 'short')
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
    const { visitor, at, orders } = await buyerOf(storefront, design, 'short')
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
    const { visitor, at, orders } = await buyerOf(storefront, design, 'short')
    const page = await openLive(visitor, at(`${CHECKOUT}?error=declined`))
    await page.getByText('Σφάλμα πληρωμής').first().waitFor()
    await order(page, [WORDS.last])
    expect(orders).toHaveLength(1)
    await visitor.close()
  }, 60000)

  it('is refused for a legal text that changed with that text beside the button, above the sections', async () => {
    const { visitor, at, orders } = await buyerOf(storefront, design, 'short')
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

  it('focuses the first invalid field as the page shows it when step 1 is submitted empty', async () => {
    const { visitor, at } = await buyerOf(storefront, design, 'short')
    const page = await openLive(visitor, at(CHECKOUT))
    await buttonOf(page, 'details').click()
    const expected = design === 'webside'
      ? 'input[autocomplete="given-name"]'
      : 'input[autocomplete="email"]'
    await vi.waitFor(async () => expect(await page.evaluate(
      selector => document.activeElement === document.querySelector(selector),
      expected,
    )).toBe(true), { timeout: 5000 })
    await visitor.close()
  }, 60000)

  it('says the store takes no deliveries now with its contact when no shippable country exists', async () => {
    const { visitor, at } = await buyerOf(storefront, design, 'no-delivery')
    const page = await openLive(visitor, at(CHECKOUT))
    const notice = page.getByTestId('checkout-no-delivery')
    await notice.waitFor()
    await expect(notice.getByText('Δεν πραγματοποιούνται αποστολές αυτή τη στιγμή').isVisible()).resolves.toBe(true)
    await expect(notice.getByRole('link', { name: '2310000000' }).isVisible()).resolves.toBe(true)
    await expect(notice.getByRole('link', { name: 'store@example.com' }).isVisible()).resolves.toBe(true)
    await expect(notice.getByRole('link', { name: 'Επικοινωνία' }).isVisible()).resolves.toBe(true)
    expect(await page.locator('input[type="tel"]').count()).toBe(0)
    expect(await page.getByText('+290').count()).toBe(0)
    await visitor.close()
  }, 60000)
})

/** The section's own script, which the page asks for by itself, and the one of the window a shopper opened beside the button. */
const LATE_SCRIPTS = { 'a section': BANNER, 'the window of the guarantee': 'components/LegalGuarantee/Dialog.vue' } as const

describe.concurrent.each(DESIGNS)('an order on its way in the design %s, when a script of the page is lost', (design) => {
  it.each((['a guest', 'a signed-in shopper, who typed nothing'] as const).flatMap(who => (Object.keys(LATE_SCRIPTS) as (keyof typeof LATE_SCRIPTS)[]).map(what => [who, what] as const)))('keeps the page of %s that lost %s, and reaches its confirmation', async (who, what) => {
    const { visitor, at, orders } = await buyerOf(storefront, design, 'faulty')
    const [lost, answered] = [Promise.withResolvers<true>(), Promise.withResolvers<true>()]
    await visitor.route(`**${chunkOf(LATE_SCRIPTS[what])}`, async (route) => {
      await lost.promise
      await route.abort('connectionfailed')
    })
    await visitor.route('**/api/orders', async (route) => {
      await answered.promise
      await route.continue()
    })
    if (who !== 'a guest') await signIn(visitor, at('/'))
    const page = await openLive(visitor, at(CHECKOUT))
    let loads = 0
    page.on('request', request => request.isNavigationRequest() && new URL(request.url()).pathname === CHECKOUT && loads++)
    if (who === 'a guest') {
      await throughDetails(page)
      await throughDelivery(page)
    }
    else {
      await buttonOf(page, 'details').click()
      await buttonOf(page, 'delivery').click()
      await buttonOf(page, 'payment').waitFor()
    }
    if (what !== 'a section') await page.getByTestId('legal-guarantee-reminder').filter({ visible: true }).first().click()
    await throughPayment(page)
    await vi.waitFor(() => expect(orders).toHaveLength(1))

    lost.resolve(true)
    // It is told, with nothing to press that would cut the order off.
    const notice = page.getByText('Ένα μέρος της σελίδας δεν φορτώθηκε')
    await notice.first().waitFor()
    expect([loads, await page.getByRole('button', { name: 'Νέα φόρτωση' }).count()]).toEqual([0, 0])

    answered.resolve(true)
    await confirmed(page)
    expect([loads, orders.length]).toEqual([0, 1])
    await visitor.close()
  }, 60000)
})

it('no page was answered wrongly, and each section that threw was reported', async () => {
  // Once from the checkout to the confirmation, and once as that is read again, where the one of the payment never comes.
  const thrown = DESIGNS.length * (FAULTS.length + FAULTS.length - 1)
  await vi.waitFor(() => expect(framedFaults().thrown).toHaveLength(thrown))
  expect(framedFaults().others).toEqual([])
})
