import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { CHECKOUT_STEP, CHECKOUT_STEP_FORM_ID } from '../../app/utils/checkoutOrder'
import { makeCart } from '../fixtures/cart'
import { makeCheckoutQuote } from '../fixtures/checkoutQuote'
import { makeContentPage } from '../fixtures/contentPage'
import { makeOrder } from '../fixtures/order'
import { makePayWay } from '../fixtures/payWay'
import { sendJson } from '../helpers/e2e'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { atRest } from './atRest'
import { browserStoreUpstream, DESIGNS, faults, hostOf } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * Paying online, driven by the keyboard: the order button while Django answers
 * and refuses, and the view that takes the payment step's place once the order
 * waits to be paid, against a provider that cannot open its page. Only a browser
 * drops the focus to the page's top when the control that has it is off, or
 * leaves with what it stood in.
 */
const PROVIDERS = [
  { provider: 'Viva', payWay: makePayWay({ id: 11, key: 'VIVA_WALLET', providerCode: 'viva_wallet', settlement: 'online' }) },
  { provider: 'Stripe', payWay: makePayWay({ id: 12, key: 'STRIPE', providerCode: 'stripe', settlement: 'online' }) },
] as const
const ORDER = makeOrder({ id: 4812 })
const REFUSAL = 'Ο πάροχος δεν απαντά.'
/** How often a payment page was asked for, by store. */
const asked = new Map<string, number>()
/** What Django refuses with a 409, by store and call: in turn, each once its `until` is over. Then it answers as ever. */
const refusals = new Map<string, { body: unknown, until?: Promise<true> }[]>()

const listed = <T>(results: T[]) => ({ count: results.length, links: { next: null, previous: null }, totalPages: 1, pageSize: 100, pageTotalResults: results.length, page: 1, results })
/** A checkout legal text with the version an order names it by. */
const legalText = (slug: string) => makeContentPage({ slug, contentHashes: { el: 'a'.repeat(64) } })

const upstream: FakeDjangoHandler = async (req, res, url) => {
  const call = `${req.method} ${url.pathname.replace('/api/v1', '')}`
  const store = String(req.headers['x-forwarded-host'])
  const refusal = refusals.get(`${store} ${call}`)?.shift()
  if (refusal) {
    await refusal.until
    return sendJson(res, refusal.body, 409)
  }
  if (call === `POST /order/${ORDER.id}/create_checkout_session`) {
    asked.set(store, (asked.get(store) ?? 0) + 1)
    return sendJson(res, { detail: REFUSAL }, 400)
  }
  const answers: Record<string, () => unknown> = {
    'GET /pay_way': () => listed(PROVIDERS.map(({ payWay }) => payWay)),
    'GET /content-page/terms': () => legalText('terms'),
    'GET /content-page/privacy': () => legalText('privacy'),
    'POST /cart/reserve-stock': () => ({ reservationIds: [1], message: '' }),
    'POST /cart/release-reservations': () => ({ message: '', releasedCount: 1 }),
    'POST /order': () => ORDER,
  }
  const answer = answers[call]
  return answer ? sendJson(res, answer()) : browserStoreUpstream(req, res, url)
}

let storefront: Storefront

beforeAll(async () => {
  storefront = await startStorefront({ upstream })
})

afterAll(async () => {
  await storefront?.stop()
})

/** The button of a step, whichever design draws it. */
const forward = (page: Page, step: keyof typeof CHECKOUT_STEP) => page.locator(`button[form="${CHECKOUT_STEP_FORM_ID[CHECKOUT_STEP[step]]}"]:visible`)

/** The checkout of a guest with a cart, on a phone. */
async function openCheckout(design: Design, query = ''): Promise<Page> {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', timezoneId: 'Europe/Athens', reducedMotion: 'reduce', viewport: { width: 390, height: 844 } })
  visitor.on('weberror', error => faults.add(`browser: ${error.error()}`))
  // Saves data, so no page fetches the pages it links to.
  await visitor.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true } })
  })
  await visitor.addCookies([{ name: 'cart-id', value: makeCart().uuid, domain: hostOf(design), path: '/' }])
  const page = await visitor.newPage()
  page.setDefaultTimeout(15000)
  const response = await page.goto(storefront.url(design, `/checkout${query}`))
  expect(response!.status(), [...faults].join('\n')).toBe(200)
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  return page
}

/**
 * Their checkout at the payment step, with a pay way chosen and the total it
 * comes to. Choosing another than the first asks for one, and until it is there
 * the button refuses a press; `press` of Playwright waits for nothing.
 */
async function atPayment(design: Design, payWay: number): Promise<Page> {
  const page = await openCheckout(design)
  await page.locator('input[autocomplete="email"]').fill('shopper@example.com')
  await page.locator('input[type="tel"]').fill('6912345678')
  await page.locator('input[autocomplete="given-name"]').fill('Νίκος')
  await page.locator('input[autocomplete="family-name"]').fill('Παπαδόπουλος')
  await forward(page, 'details').click()
  await page.locator('input[autocomplete="address-line1"]').fill('Ερμού 12')
  await page.locator('input[autocomplete="address-level2"]').fill('Αθήνα')
  await page.locator('input[autocomplete="postal-code"]').fill('10563')
  await forward(page, 'delivery').click()
  await page.locator(`input[type="radio"][value="${payWay}"], button[role="radio"][value="${payWay}"]`).first().click()
  await forward(page, 'payment').and(page.locator('[aria-disabled="false"]')).waitFor()
  return page
}

/** The words of what has the focus: nothing for the page itself. */
const focused = (page: Page) => page.evaluate(() => {
  const { activeElement: element, body } = document
  return element === body ? undefined : element!.textContent!.trim()
})

/** Each time the page sends `path`, from now on. */
function sentTo(page: Page, path: string): string[] {
  const sent: string[] = []
  page.on('request', request => request.method() === 'POST' && new URL(request.url()).pathname === path && sent.push(request.url()))
  return sent
}

describe.each(DESIGNS)('%s: the online payment view', (design) => {
  it.each(PROVIDERS)('keeps the keyboard with the shopper as it opens, as $provider is tried again, and on the way back', async ({ payWay }) => {
    const page = await atPayment(design, payWay.id)
    const before = asked.get(hostOf(design)) ?? 0
    let scrolled: number | undefined
    await page.route('**/create-checkout-session*', async (route) => {
      scrolled = await page.evaluate(() => window.scrollY)
      await route.continue()
    }, { times: 1 })

    await forward(page, 'payment').press('Enter')

    // The view's heading, at the top of the page, where a phone's button at the end left it far below.
    await page.getByText(REFUSAL).first().waitFor()
    expect(await focused(page)).toMatch(/^Ολοκλήρωση πληρωμής$/i)
    await atRest(page)
    // There before the provider answered, too: what comes then would move a page still on its way.
    expect([scrolled, await page.evaluate(() => window.scrollY)]).toEqual([0, 0])

    // One live region from the first try to the last: a screen reader hears a retry that fails as well.
    const said = page.getByRole('status').filter({ hasText: 'Η σελίδα πληρωμής δεν άνοιξε.' })
    const region = await said.elementHandle()
    await page.getByRole('button', { name: 'Επανάληψη' }).press('Enter')
    await expect.poll(() => asked.get(hostOf(design))).toBe(before + 2)
    await said.waitFor({ state: 'attached' })
    expect(await said.evaluate((now, first) => now === first, region)).toBe(true)
    expect(await focused(page)).toBe('Επανάληψη')

    await page.locator('#main-content').getByRole('button', { name: 'Επιστροφή' }).press('Enter')
    await forward(page, 'payment').waitFor()
    expect(await page.evaluate(() => document.activeElement?.closest('[aria-current]')?.textContent)).toContain('Πληρωμή')
    await page.context().close()
  })

  it('leaves the keyboard on the order button while the order is answered and when its total changed, and sends one order however often it is pressed', async () => {
    const page = await atPayment(design, PROVIDERS[0].payWay.id)
    const sent = sentTo(page, '/api/orders')
    const { promise: until, resolve: answer } = Promise.withResolvers<true>()
    const quote = makeCheckoutQuote({ amountDue: 71.4, expectedTotal: { amount: 7140, currency: 'EUR' } })
    refusals.set(`${hostOf(design)} POST /order`, [{ body: { detail: 'Changed.', code: 'total_changed', error: { type: 'invalid_order_data', quote } }, until }])
    const pay = forward(page, 'payment')
    const holdsFocus = () => pay.evaluate(button => button === document.activeElement)

    await pay.press('Enter')
    await expect.poll(() => sent.length).toBe(1)
    expect([await holdsFocus(), await pay.getAttribute('aria-disabled')]).toEqual([true, 'true'])
    // The keys go to whatever has the focus.
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space')

    answer(true)
    const reason = page.getByRole('alert').filter({ hasText: '71,40' })
    await reason.waitFor()
    await expect.poll(() => pay.getAttribute('aria-disabled')).toBe('false')
    // On the screen of a phone, whose order button is far below it.
    const { y, height } = (await reason.boundingBox())!
    expect(y >= 0 && y + height <= page.viewportSize()!.height, `the reason stands at ${y}`).toBe(true)
    expect([await holdsFocus(), sent.length]).toEqual([true, 1])

    // The total on the page now is the one the next press accepts.
    await page.keyboard.press('Enter')
    await page.getByText(REFUSAL).first().waitFor()
    expect(sent).toHaveLength(2)
    await page.context().close()
  })

  it('sends the order again from the alert of what is out of stock, which stays with the keyboard while it is asked', async () => {
    const page = await atPayment(design, PROVIDERS[0].payWay.id)
    const sent = sentTo(page, '/api/cart/reserve-stock')
    const { promise: until, resolve: answer } = Promise.withResolvers<true>()
    const short = (requested: number) => ({ code: 'insufficient_stock', failedItems: [{ productId: 1, productName: 'Καφετιέρα', available: 1, requested }] })
    refusals.set(`${hostOf(design)} POST /cart/reserve-stock`, [{ body: short(3) }, { body: short(4), until }])
    await forward(page, 'payment').press('Enter')
    const retry = page.getByRole('button', { name: 'Δοκιμή Ξανά' })
    const holdsFocus = () => retry.evaluate(button => button === document.activeElement)
    await expect.poll(() => retry.getAttribute('aria-disabled')).toBe('false')
    await atRest(page)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)

    await retry.press('Enter')
    await expect.poll(() => sent.length).toBe(2)
    expect([await holdsFocus(), await retry.getAttribute('aria-disabled')]).toEqual([true, 'true'])
    // The key goes to whatever has the focus.
    await page.keyboard.press('Enter')

    // Still short, and by how much now.
    answer(true)
    await page.getByText('Ζητήθηκαν: 4').waitFor()
    await expect.poll(() => retry.getAttribute('aria-disabled')).toBe('false')
    expect([await holdsFocus(), sent.length]).toEqual([true, 2])

    // Held this time: the order is placed, and its payment view opens.
    await page.keyboard.press('Enter')
    await page.getByText(REFUSAL).first().waitFor()
    expect(await retry.count()).toBe(0)
    await page.context().close()
  })

  it.each([
    ['canceled=true', 'Η πληρωμή ακυρώθηκε'],
    ['error=declined', 'Σφάλμα πληρωμής'],
  ])('says what became of the payment to a shopper who comes back with ?%s, on the first step', async (query, words) => {
    const page = await openCheckout(design, `?${query}`)

    await page.getByText(words).first().waitFor()
    expect(await page.locator('#main-content [aria-current]').first().textContent()).toContain('Στοιχεία')
    await page.context().close()
  })
})

it('finds nothing wrong on the way', () => {
  // The refusals the tests ask for are logged as every refused payment page and stock hold is.
  const refused = (fault: string) => (fault.includes('"checkout:paymentPage"') && fault.includes(': 400')) || (fault.includes('"checkout:reserveStock"') && fault.includes(': 409'))
  expect([...faults].filter(fault => !refused(fault))).toEqual([])
})
