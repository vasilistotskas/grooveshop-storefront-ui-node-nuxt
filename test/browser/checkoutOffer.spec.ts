import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fixtureUuid, makePricePerUnit } from '../fixtures/product'
import { makeCart } from '../fixtures/cart'
import { makeCheckoutOffer, unpricedQuote } from '../fixtures/checkoutQuote'
import { sendJson } from '../helpers/e2e'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { browserStoreUpstream, DESIGNS, faults, hostOf } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * The product the checkout offers to add, in every design, against a Django
 * whose cart and quote follow the add: only a browser takes the focus away
 * with a removed button, and only the whole page shows the summary moving.
 */
const OFFER = makeCheckoutOffer({ pricePerUnit: makePricePerUnit(5, { priorPrice: 10 }) })
const REFUSAL = 'Δεν υπάρχει αρκετό απόθεμα για «Κλιπ». Διαθέσιμα: 0.'

interface OfferCart { added: number, soldOut: boolean }
/** Each visitor's cart, by the uuid of its cookie. */
const carts = new Map<string, OfferCart>()

const cartOf = (uuid: string, { added }: OfferCart) => makeCart({
  uuid,
  items: [{ id: 1 }, ...(added ? [{ id: 2, quantity: added, product: { id: OFFER.product.id, price: 10, vatPercent: 0 } }] : [])],
})

const upstream: FakeDjangoHandler = (req, res, url) => {
  const uuid = String(req.headers['x-cart-id'])
  const cart = carts.get(uuid)
  const path = url.pathname.replace('/api/v1', '')
  if (cart && path === '/cart') return sendJson(res, cartOf(uuid, cart))
  if (cart && path === '/cart/quote') {
    return sendJson(res, unpricedQuote(cart.added
      ? { itemsSubtotal: 70, discountTotal: 5, freeThresholdValue: 65 }
      : { checkoutOffer: cart.soldOut ? null : OFFER }))
  }
  if (cart && path === '/cart/item' && req.method === 'POST') {
    // The last unit went between the quote and the press.
    if (cart.soldOut) {
      return sendJson(res, { nonFieldErrors: [REFUSAL], code: 'insufficient_stock', fields: { nonFieldErrors: [{ message: REFUSAL, code: 'insufficient_stock' }] } }, 400)
    }
    cart.added++
    const left = cartOf(uuid, cart)
    return sendJson(res, { ...left.items.at(-1), cart: left }, 201)
  }
  browserStoreUpstream(req, res, url)
}

let storefront: Storefront

beforeAll(async () => {
  storefront = await startStorefront({ upstream })
})

afterAll(async () => {
  await storefront?.stop()
})

const ROW = '[data-testid="checkout-offer"]'
const plain = (text: string | null) => text?.replaceAll('\u00A0', ' ').trim()

/** The line of the two prices as the eye reads it, without the words for a screen reader. */
const prices = (page: Page) => page.locator(`${ROW} p`).nth(2).evaluate((line) => {
  const seen = line.cloneNode(true) as HTMLElement
  seen.querySelectorAll('.sr-only').forEach(words => words.remove())
  return seen.textContent!.replace(/\s+/g, ' ').trim()
})

/** The checkout of a shopper with a cart of their own, once it is live. */
async function checkout(design: Design, { path = '/checkout', width = 1440 } = {}): Promise<{ page: Page, cart: OfferCart }> {
  const cart = { added: 0, soldOut: false }
  const uuid = fixtureUuid(9, carts.size + 1)
  carts.set(uuid, cart)
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', timezoneId: 'Europe/Athens', reducedMotion: 'reduce', viewport: { width, height: 900 } })
  visitor.on('response', (response) => {
    // The one failure a test asks for: the add of a product that is sold out.
    const refusedAdd = cart.soldOut && response.status() === 400
      && response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/cart/items'
    if (response.status() >= 400 && !refusedAdd) faults.add(`browser: ${response.status()} ${response.url()}`)
  })
  visitor.on('weberror', error => faults.add(`browser: ${error.error()}`))
  // Saves data, so no page fetches the pages it links to.
  await visitor.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true } })
  })
  await visitor.addCookies([{ name: 'cart-id', value: uuid, domain: hostOf(design), path: '/' }])
  const page = await visitor.newPage()
  const response = await page.goto(storefront.url(design, path))
  expect(response!.status(), [...faults].join('\n')).toBe(200)
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  await page.locator(ROW).waitFor()
  return { page, cart }
}

const focused = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute('data-testid'))

describe.each(DESIGNS)('%s: the offer of the checkout', (design) => {
  it('is added once by the keyboard, at the price it said, and keeps the focus in the summary', async () => {
    const { page, cart } = await checkout(design)
    const summary = page.locator('#checkout-sidebar')
    expect(cart.added).toBe(0)
    expect(await prices(page)).toBe('5,00 € (6,67 €/λίτρο) μαζί με την παραγγελία σας, μόνο του 10,00 € (13,33 €/λίτρο)')

    await page.getByRole('button', { name: 'Προσθήκη: Κλιπ' }).focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')

    await expect.poll(() => focused(page)).toBe('checkout-offer-outcome')
    expect(await page.getByRole('status').filter({ hasText: 'Προστέθηκε στην παραγγελία: Κλιπ' }).count()).toBe(1)
    expect(await page.getByRole('button', { name: 'Προσθήκη: Κλιπ' }).count()).toBe(0)
    expect(plain(await summary.textContent())).toContain('70,00 €')
    expect(cart.added).toBe(1)
    await page.context().close()
  })

  it('says why when the last piece was sold meanwhile', async () => {
    const { page, cart } = await checkout(design)
    cart.soldOut = true

    await page.getByRole('button', { name: 'Προσθήκη: Κλιπ' }).focus()
    await page.keyboard.press('Enter')

    await expect.poll(() => focused(page)).toBe('checkout-offer-outcome')
    expect(await page.locator('[data-testid="checkout-offer-outcome"]').textContent().then(plain)).toBe(REFUSAL)
    expect(await page.getByRole('button', { name: 'Προσθήκη: Κλιπ' }).count()).toBe(0)
    await page.context().close()
  })

  it('fits a phone, in English too', async () => {
    const { page } = await checkout(design, { path: '/en/checkout', width: 360 })

    expect(await prices(page)).toBe('€5.00 (€6.67/litre) with your order, €10.00 (€13.33/litre) on its own')
    expect((await page.getByRole('button', { name: 'Add: Κλιπ' }).boundingBox())!.height).toBeGreaterThanOrEqual(44)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    await page.context().close()
  })
})

it('finds nothing wrong on the way', () => {
  // The refusal a test asks for is logged as every refused add is.
  const refused = (fault: string) => fault.includes('"cart:createItem"') && fault.includes('"insufficient_stock"')
  expect([...faults].filter(fault => !refused(fault))).toEqual([])
})
