import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { CHECKOUT_STEP, CHECKOUT_STEP_FORM_ID } from '../../app/utils/checkoutOrder'
import { makeCart } from '../fixtures/cart'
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
 * The view that takes the payment step's place once an order waits to be paid
 * online, driven by the keyboard, against a provider that cannot open its
 * page: the control that was pressed leaves with what it stood in, and only a
 * browser then drops the focus to the page's top.
 */
const PROVIDERS = [
  { provider: 'Viva', payWay: makePayWay({ id: 11, key: 'VIVA_WALLET', providerCode: 'viva_wallet', settlement: 'online' }) },
  { provider: 'Stripe', payWay: makePayWay({ id: 12, key: 'STRIPE', providerCode: 'stripe', settlement: 'online' }) },
] as const
const ORDER = makeOrder({ id: 4812 })
const REFUSAL = 'Ο πάροχος δεν απαντά.'
/** How often a payment page was asked for, by store. */
const asked = new Map<string, number>()

const listed = <T>(results: T[]) => ({ count: results.length, links: { next: null, previous: null }, totalPages: 1, pageSize: 100, pageTotalResults: results.length, page: 1, results })
/** A checkout legal text with the version an order names it by. */
const legalText = (slug: string) => makeContentPage({ slug, contentHashes: { el: 'a'.repeat(64) } })

const upstream: FakeDjangoHandler = (req, res, url) => {
  const call = `${req.method} ${url.pathname.replace('/api/v1', '')}`
  if (call === `POST /order/${ORDER.id}/create_checkout_session`) {
    const store = String(req.headers['x-forwarded-host'])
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

/** A guest at the payment step of the checkout on a phone, with a pay way chosen. */
async function atPayment(design: Design, payWay: number): Promise<Page> {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', timezoneId: 'Europe/Athens', reducedMotion: 'reduce', viewport: { width: 390, height: 844 } })
  visitor.on('weberror', error => faults.add(`browser: ${error.error()}`))
  // Saves data, so no page fetches the pages it links to.
  await visitor.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true } })
  })
  await visitor.addCookies([{ name: 'cart-id', value: makeCart().uuid, domain: hostOf(design), path: '/' }])
  const page = await visitor.newPage()
  page.setDefaultTimeout(15000)
  const response = await page.goto(storefront.url(design, '/checkout'))
  expect(response!.status(), [...faults].join('\n')).toBe(200)
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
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
  return page
}

/** The words of what has the focus: nothing for the page itself. */
const focused = (page: Page) => page.evaluate(() => {
  const { activeElement: element, body } = document
  return element === body ? undefined : element!.textContent!.trim()
})

describe.each(DESIGNS)('%s: the online payment view', (design) => {
  it.each(PROVIDERS)('keeps the keyboard with the shopper as it opens, as $provider is tried again, and on the way back', async ({ payWay }) => {
    const page = await atPayment(design, payWay.id)
    const before = asked.get(hostOf(design)) ?? 0

    await forward(page, 'payment').press('Enter')

    // The view's heading, at the top of the page, where a phone's button at the end left it far below.
    await page.getByText(REFUSAL).first().waitFor()
    expect(await focused(page)).toMatch(/^Ολοκλήρωση πληρωμής$/i)
    await atRest(page)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)

    await page.getByRole('button', { name: 'Επανάληψη' }).press('Enter')
    await expect.poll(() => asked.get(hostOf(design))).toBe(before + 2)
    await page.getByText(REFUSAL).first().waitFor()
    expect(await focused(page)).toBe('Επανάληψη')

    await page.locator('#main-content').getByRole('button', { name: 'Επιστροφή' }).press('Enter')
    await forward(page, 'payment').waitFor()
    expect(await page.evaluate(() => document.activeElement?.closest('[aria-current]')?.textContent)).toContain('Πληρωμή')
    await page.context().close()
  })
})

it('finds nothing wrong on the way', () => {
  // The refusals the test asks for are logged as every refused payment page is.
  const refused = (fault: string) => /"(?:vivaWallet|stripe):checkoutSession"/.test(fault) && fault.includes(': 400')
  expect([...faults].filter(fault => !refused(fault))).toEqual([])
})
