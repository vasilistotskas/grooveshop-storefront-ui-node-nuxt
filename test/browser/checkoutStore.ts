import type { BrowserContext, BrowserContextOptions, Page } from 'playwright-core'
import type { OrderDetail } from '../../shared/openapi/types.gen'
import { CHECKOUT_STEP, CHECKOUT_STEP_FORM_ID } from '../../app/utils/checkoutOrder'
import { makeBusinessProfile } from '../fixtures/business'
import { makeCart, makeCartItem } from '../fixtures/cart'
import { makeCartQuote, unpricedQuote } from '../fixtures/checkoutQuote'
import { makeContentPage } from '../fixtures/contentPage'
import { makeOrder, makeOrderItem } from '../fixtures/order'
import { makePayWay } from '../fixtures/payWay'
import { fixtureUuid } from '../fixtures/product'
import { sendJson } from '../helpers/e2e'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { accountStoreUpstream } from './accountStore'
import { framedStore } from './framedStore'
import { ALLOWS_NOTHING, PIXELS, decide } from './pixels'
import { VIEWPORTS } from './sectionsBelow'
import type { Design } from './store'
import type { Storefront } from './storefront'

/**
 * Django's side of an order for the `browser` project: a cart, its price, and
 * an order placed with either way to pay.
 */
const CART = makeCart({ uuid: fixtureUuid(2, 21), items: [{ id: 1, quantity: 1, product: { id: 1 } }, { id: 2, quantity: 2, product: { id: 2 } }] })
export const PRODUCTS = ['Προϊόν 1', 'Προϊόν 2'] as const
export const PAY_WAYS = { delivery: /Αντικαταβολή/, online: /Κάρτα/ } as const

/** The order the checkout places, and one a payment provider brought its shopper back from. */
export const ORDERS = { placed: { id: 41, uuid: fixtureUuid(6, 41) }, paid: { id: 42, uuid: fixtureUuid(6, 42) } } as const
/** The id of Django's own report of the purchase, which the pixel's carries. */
export const PURCHASE_EVENT = 'b'.repeat(32)
const PLACED = {
  items: [makeOrderItem({ id: 1, order: ORDERS.placed.id, totalPrice: 60 })],
  amountDue: 63,
  shippingPrice: 3,
  totalPriceItems: 60,
  totalPriceExtra: 3,
  pricingBreakdown: { itemsSubtotal: 60, shippingCost: 3, grandTotal: 63, currency: 'EUR' },
  metaEventIds: { purchase: PURCHASE_EVENT },
} satisfies Partial<OrderDetail>
const ONLINE = { isOnlinePayment: true, isCollectedOnDelivery: false, payWay: 2, payWayKey: 'CREDIT_CARD' } satisfies Partial<OrderDetail>

const paged = <T>(results: T[]) => ({ count: results.length, links: { next: null, previous: null }, totalPages: 1, pageSize: 100, pageTotalResults: results.length, page: 1, results })
const VERSION = 'a'.repeat(64)

async function bodyOf(req: Parameters<FakeDjangoHandler>[0]): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  return JSON.parse(Buffer.concat(chunks).toString() || '{}') as Record<string, unknown>
}

/** An order's reads and writes, and for the rest the account's and the store's own. */
export const checkoutStoreUpstream: FakeDjangoHandler = async (req, res, url) => {
  const path = url.pathname.replace('/api/v1', '')
  const host = String(req.headers['x-forwarded-host'] ?? '')
  if (host.startsWith('no-delivery.')) {
    if (req.method === 'GET' && path === '/country' && url.searchParams.get('shippable') === 'true') {
      return sendJson(res, paged([]))
    }
    if (req.method === 'GET' && path === '/shipping/policy') {
      return sendJson(res, [])
    }
  }
  switch (`${req.method} ${path}`) {
    case 'GET /cart':
      return sendJson(res, CART)
    case 'POST /cart/quote': {
      const { payWayId } = await bodyOf(req)
      return sendJson(res, payWayId ? makeCartQuote() : unpricedQuote({ shipping: { price: 3, waivedBy: null } }))
    }
    // Into a cart of its own: the one ordered is let go.
    case 'POST /cart/item': {
      const line = await bodyOf(req)
      const item = { quantity: Number(line.quantity), product: { id: Number(line.product) } }
      return sendJson(res, { ...makeCartItem(item), cart: makeCart({ uuid: fixtureUuid(2, 22), items: [item] }) }, 201)
    }
    case 'POST /cart/reserve-stock':
      return sendJson(res, { reservationIds: [1, 2], message: 'Reserved.' })
    case 'POST /cart/release-reservations':
      return sendJson(res, { message: 'Released.', releasedCount: 2 })
    case 'GET /pay_way':
      return sendJson(res, paged([
        makePayWay({ id: 1 }),
        makePayWay({ id: 2, key: 'CREDIT_CARD', providerCode: 'viva_wallet', settlement: 'online' }),
      ]))
    // The signed-in shopper buys for a business, so for an invoice, which takes a number that adds up.
    case 'GET /b2b/profile':
      return sendJson(res, makeBusinessProfile({ vatId: '094014201' }))
    case 'GET /content-page/terms':
    case 'GET /content-page/privacy':
      return sendJson(res, makeContentPage({ slug: path.split('/').at(-1)!, contentHashes: { el: VERSION, en: VERSION } }))
    case 'POST /order': {
      const { payWayId } = await bodyOf(req)
      return sendJson(res, makeOrder({ ...PLACED, ...ORDERS.placed, ...(payWayId === 2 && ONLINE) }), 201)
    }
    // The provider's page, which here has the shopper pay and brings them straight back.
    case `POST /order/${ORDERS.placed.id}/create_checkout_session`: {
      const { successUrl } = await bodyOf(req)
      return sendJson(res, { sessionId: 'cs_test', checkoutUrl: String(successUrl).replace(ORDERS.placed.uuid, ORDERS.paid.uuid).replace('{CHECKOUT_SESSION_ID}', 'cs_test'), status: 'open', amount: '63.00', currency: 'EUR', provider: 'viva_wallet', expiresAt: '2099-01-01T00:00:00Z' })
    }
    case 'POST /shipping/acs/address-validation':
      return sendJson(res, {})
    case 'POST /recommendations/events':
      return sendJson(res, { detail: 'Recorded.', impressionId: fixtureUuid(8, 1) })
    case `GET /order/uuid/${ORDERS.placed.uuid}`:
      return sendJson(res, makeOrder({ ...PLACED, ...ORDERS.placed }))
    case `GET /order/uuid/${ORDERS.paid.uuid}`:
      return sendJson(res, makeOrder({ ...PLACED, ...ORDERS.paid, ...ONLINE, isPaid: true, paymentStatus: 'COMPLETED' }))
    default:
      return accountStoreUpstream(req, res, url)
  }
}

/** Gives `visitor` a cart to check out in the store at `origin`. */
export const holdOrder = (visitor: BrowserContext, origin: string) => visitor.addCookies([{ name: 'cart-id', value: CART.uuid, url: origin }])
export const CHECKOUT_COOKIE = `cart-id=${CART.uuid}`

/** The button that sends the step's form, whichever design draws it. */
export const buttonOf = (page: Page, step: keyof typeof CHECKOUT_STEP) => page.locator(`button[form="${CHECKOUT_STEP_FORM_ID[CHECKOUT_STEP[step]]}"]:visible`).first()

/** Fills the step in and presses its button: the details, then the delivery to an address. */
export async function throughDetails(page: Page): Promise<void> {
  await page.locator('input[autocomplete="email"]').fill('shopper@example.com')
  await page.locator('input[type="tel"]').fill('6912345678')
  await page.locator('input[autocomplete="given-name"]').fill('Νίκος')
  await page.locator('input[autocomplete="family-name"]').fill('Παπαδόπουλος')
  await buttonOf(page, 'details').click()
  await page.locator('input[autocomplete="address-line1"]').waitFor()
}
export async function throughDelivery(page: Page): Promise<void> {
  await page.locator('input[autocomplete="address-line1"]').fill('Τσιμισκή 100')
  await page.locator('input[autocomplete="address-level2"]').fill('Θεσσαλονίκη')
  await page.locator('input[autocomplete="postal-code"]').fill('54622')
  await buttonOf(page, 'delivery').click()
  await buttonOf(page, 'payment').waitFor()
}
/** Chooses a way to pay and presses the order button, once Django has said what the order costs. */
export async function throughPayment(page: Page, payWay: keyof typeof PAY_WAYS = 'delivery'): Promise<void> {
  await page.getByRole('radio', { name: PAY_WAYS[payWay] }).click()
  await buttonOf(page, 'payment').and(page.locator(':enabled')).click()
}

export const CHECKOUT = '/checkout'
export const CONFIRMATION = '/checkout/success'
/** The way out of the contract, which is on every page. */
export const WITHDRAWAL = 'Υπαναχώρηση από τη σύμβαση εδώ'

/** Django with the checkout and the confirmation as stores saved them, for a store with services a visitor chooses about: its pages offer the cookie settings. */
export const checkoutPagesStore = () => framedStore(['checkout', 'checkout-success'], (req, res, url) => {
  if (url.pathname.endsWith('/tenant/resolve')) {
    const { end } = res
    res.end = ((body: string) => end.call(res, JSON.stringify({ ...JSON.parse(body) as object, ...PIXELS }), 'utf8')) as typeof res.end
  }
  return checkoutStoreUpstream(req, res, url)
})

/** A guest with a cart at the store `word`, who allowed no service, and the orders their pages send. */
export async function buyerOf(storefront: Storefront, design: Design, word: string | undefined, options: BrowserContextOptions = {}) {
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

/** Once the confirmation has its order. */
export async function confirmed(page: Page, { id }: (typeof ORDERS)[keyof typeof ORDERS] = ORDERS.placed): Promise<void> {
  await page.waitForURL(url => url.pathname === CONFIRMATION)
  await page.locator('#main-content').getByText(`#${id}`).waitFor()
}
