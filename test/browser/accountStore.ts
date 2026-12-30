import type { IncomingMessage, ServerResponse } from 'node:http'
import type { BrowserContext } from 'playwright-core'
import { makeAllAuthSession, makeAuthenticator, makeEmailAddress, makeProviderAccount, makeSessionResponse } from '../fixtures/allauth'
import { makeAcsShipment, makeAcsStation, makeAcsTrackingEvent } from '../fixtures/acs'
import { makeBlogPost } from '../fixtures/blog'
import { makeBusinessProfile } from '../fixtures/business'
import { makeCart } from '../fixtures/cart'
import { makeOrder, makeOrderItem, makeOrderListItem } from '../fixtures/order'
import { FIXTURE_TIMESTAMP, fixtureUuid, makeProductReview } from '../fixtures/product'
import { makeSummary, makeTransaction, makeTransactionPage } from '../fixtures/loyalty'
import { makeGiftCard } from '../fixtures/giftCard'
import { makeEmailPreferences, makeSubscriptionTopic, makeUserSubscription } from '../fixtures/subscription'
import { makeNotificationUserDetail, makeUserAddress, makeUserDetails } from '../fixtures/user'
import { makeWithdrawalEligibility } from '../fixtures/withdrawal'
import { requestAs, sendJson } from '../helpers/e2e'
import type { ProductRetrieve } from '../../shared/openapi/types.gen'
import { infoStoreUpstream } from './infoStore'
import { PRODUCTS } from './productStore'
import { wordOf } from './store'

/** An order on its way to a pickup point, with all that its page says of a parcel. */
const VOUCHER = '7200123456'
const ORDER = makeOrder({
  id: 1,
  status: 'SHIPPED',
  items: [makeOrderItem()],
  // A step a member of the store's staff made, which its page signs with their name.
  orderTimeline: [{ changeType: 'STATUS', timestamp: FIXTURE_TIMESTAMP, description: 'Η παραγγελία στάλθηκε', user: 'Μαρία Παπαδοπούλου' }],
  shipmentProviderCode: 'acs',
  trackingDetails: { trackingNumber: VOUCHER, shippingCarrier: 'acs', hasTracking: true, trackingUrl: `https://courier.example/${VOUCHER}`, estimatedDelivery: '2026-12-30' },
  acsShipment: makeAcsShipment({ voucherNo: VOUCHER, labelUrl: '/label.pdf', shipmentState: 'in_transit', lastEventAt: FIXTURE_TIMESTAMP, station: makeAcsStation(), events: [makeAcsTrackingEvent()] }),
})

/**
 * Django's side of a signed-in shopper for the `browser` project: an account
 * with something in every list, and a cart to check out. A visitor signs in as
 * the sign-in form does (`signIn`), so the session is the storefront's own.
 */
const USER_ID = 9
const PICTURE = { mainImagePath: 'media/store/uploads/picture.jpg', mainImageWidth: 1200, mainImageHeight: 900 }

const CART = makeCart({ items: [{ quantity: 1 }, { quantity: 2 }] })
const paged = <T>(results: T[]) => ({ count: results.length, links: { next: null, previous: null }, totalPages: 1, pageSize: 100, pageTotalResults: results.length, page: 1, results })
const favourite = (product: ProductRetrieve) => ({ id: product.id, uuid: fixtureUuid(7, product.id), userId: USER_ID, userUsername: 'shopper', product, createdAt: FIXTURE_TIMESTAMP })

const ANSWERS: Record<string, (query: URLSearchParams) => unknown> = {
  'GET /cart': () => CART,
  'POST /cart/claim': () => ({ cart: CART, merged: false }),
  'POST /_allauth/app/v1/auth/login': () => ({ ...makeSessionResponse({ user: { id: USER_ID } }), meta: { is_authenticated: true, session_token: 'a-shopper', access_token: 'a-shopper' } }),
  'GET /_allauth/app/v1/auth/session': () => ({ ...makeSessionResponse({ user: { id: USER_ID } }), meta: { is_authenticated: true } }),
  'GET /_allauth/app/v1/account/email': () => ({ status: 200, data: [
    makeEmailAddress({ email: 'shopper@example.com', primary: true, verified: true }),
    makeEmailAddress({ email: 'work@example.com', primary: false, verified: true }),
    makeEmailAddress({ email: 'new@example.com', primary: false, verified: false }),
  ] }),
  'GET /_allauth/app/v1/account/authenticators': () => ({ status: 200, data: [makeAuthenticator('webauthn'), makeAuthenticator('totp'), makeAuthenticator('recovery_codes')] }),
  'GET /_allauth/app/v1/account/authenticators/recovery-codes': () => ({ status: 200, data: { ...makeAuthenticator('recovery_codes'), unused_codes: Array.from({ length: 10 }, (_, index) => `1234567${index}`) } }),
  'GET /_allauth/app/v1/account/authenticators/totp/svg': () => ({ status: 200, data: makeAuthenticator('totp') }),
  [`GET /user/account/${USER_ID}`]: () => makeUserDetails({ id: USER_ID, country: 'GR' }),
  [`GET /user/account/${USER_ID}/favourite_products`]: () => paged([PRODUCTS.offered, PRODUCTS.soldOut].map(favourite)),
  [`GET /user/account/${USER_ID}/liked_blog_posts`]: () => paged([1, 2].map(id => makeBlogPost({ id, ...PICTURE }))),
  [`GET /user/account/${USER_ID}/product_reviews`]: () => paged([1, 2].map(id => makeProductReview({ id }))),
  'GET /order/my_orders': () => paged([1, 2].map(id => makeOrderListItem({ id }))),
  [`GET /user/account/${USER_ID}/notifications`]: () => paged([]),
  'GET /notification/user/unseen_count': () => ({ count: 0 }),
  'GET /_allauth/app/v1/auth/sessions': () => ({ status: 200, data: [makeAllAuthSession({ is_current: true })] }),
  'GET /_allauth/app/v1/account/providers': () => ({ status: 200, data: [] }),
  'POST /websocket/ticket': () => ({ ticket: 'a-ticket', expiresIn: 30 }),
  'POST /product/favourite/favourites_by_products': () => [],
  'POST /blog/post/liked_posts': () => ({ postIds: [] }),
  'GET /product/alert': () => paged([]),
  'GET /b2b/prices': () => [],
  'GET /b2b/profile': () => makeBusinessProfile(),
  'POST /recommendations/events': () => ({ detail: 'Recorded.', impressionId: fixtureUuid(8, 1) }),
  'GET /loyalty/summary': () => makeSummary(),
  'GET /loyalty/product/points': () => [],
  // The list without its pages, for a reader that asks for it so.
  'GET /giftcard/mine': query => query.get('pagination') === 'false' ? [] : paged([]),
  'POST /shipping/acs/address-validation': () => ({}),
  'GET /user/address': () => paged([1, 2].map(id => makeUserAddress({ id, isMain: id === 1 }))),
  'GET /user/address/1': () => makeUserAddress({ id: 1, isMain: true }),
  'GET /order/1': () => ORDER,
  // What the order's confirmation reads it by.
  [`GET /order/uuid/${ORDER.uuid}`]: () => ORDER,
  // Within the period of withdrawal: the order's page offers it.
  'GET /order/1/withdrawal-eligibility': () => makeWithdrawalEligibility(),
  'GET /order/1/withdrawals': () => [],
  [`GET /user/account/${USER_ID}/data_exports`]: () => paged([]),
  'GET /user/email-preferences': () => makeEmailPreferences(),
  'GET /user/subscription': () => paged([]),
  'GET /user/subscription/topic': () => paged([]),
  'GET /loyalty/transactions': () => makeTransactionPage([makeTransaction({ id: 1 })]),
}

/** The store, by its first word, whose shopper also has something in the lists the others leave empty. */
export const FILLED = 'filled'
const FILLED_ANSWERS: typeof ANSWERS = {
  'GET /_allauth/app/v1/account/providers': () => ({ status: 200, data: [makeProviderAccount()] }),
  [`GET /user/account/${USER_ID}/notifications`]: () => paged([
    makeNotificationUserDetail({ id: 1, notification: { link: '/account/orders/1', category: 'ORDER' } }),
    makeNotificationUserDetail({ id: 2, seen: true }),
  ]),
  'GET /giftcard/mine': query => query.get('pagination') === 'false' ? [makeGiftCard()] : paged([makeGiftCard()]),
  'GET /user/subscription': () => paged([makeUserSubscription({ topic: 1 })]),
  'GET /user/subscription/topic': () => paged([makeSubscriptionTopic({ id: 1 }), makeSubscriptionTopic({ id: 2 })]),
  // No tier above this one: the loyalty page says so instead of how far the next is.
  'GET /loyalty/summary': () => makeSummary({ pointsToNextTier: null }),
  [`GET /user/account/${USER_ID}/data_exports`]: () => paged([{ id: 1, status: 'ready', fileSize: 2048, expiresAt: '2099-01-01T00:00:00Z', createdAt: FIXTURE_TIMESTAMP }]),
}
/** The pages `FILLED` has more to draw on. */
export const FILLED_PAGES = ['/account/notifications', '/account/gift-cards', '/account/subscriptions', '/account/settings/privacy', '/account/providers', '/account'] as const

/** The confirmation of the shopper's order, as this tab keeps how it was reached (`app/utils/checkoutArrival.ts`). */
export const ARRIVAL = { orderUuid: ORDER.uuid }

/** The stores, by their first word, whose shopper has no app for the second step yet: the page that sets one up is theirs alone. One saved its account's pages (`framedStore`), the other did not. */
export const NO_APP = 'no-app'
export const NO_APP_UNSAVED = `${NO_APP}-unsaved`

/** Every page of the account that its frame holds, the overview first. The one that sets up an app is drawn in the store of `NO_APP`. */
export const ACCOUNT_PAGES = [
  '/account', '/account/orders', '/account/orders/1', '/account/addresses', '/account/addresses/new', '/account/addresses/1/edit',
  '/account/favourites/products', '/account/favourites/posts', '/account/reviews', '/account/notifications', '/account/loyalty',
  '/account/gift-cards', '/account/business', '/account/subscriptions', '/account/settings', '/account/settings/privacy',
  '/account/security', '/account/email', '/account/password/change', '/account/providers', '/account/sessions', '/account/2fa',
  '/account/2fa/totp/activate', '/account/2fa/totp/deactivate', '/account/2fa/recovery-codes', '/account/2fa/recovery-codes/generate',
  '/account/2fa/webauthn', '/account/2fa/webauthn/add',
] as const

/** The signed-in shopper's reads, and for the rest the store's own. */
export function accountStoreUpstream(req: IncomingMessage, res: ServerResponse, url: URL): void {
  const path = url.pathname.replace('/api/v1', '')
  if ([NO_APP, NO_APP_UNSAVED].includes(wordOf(req))) {
    if (path === '/_allauth/app/v1/account/authenticators/totp/svg') return sendJson(res, { status: 404, meta: { secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', totp_url: 'otpauth://totp/store', totp_svg: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200"/></svg>' } }, 404)
    if (path === '/_allauth/app/v1/account/authenticators' && req.method === 'GET') return sendJson(res, { status: 200, data: [makeAuthenticator('webauthn')] })
  }
  const filled = wordOf(req) === FILLED ? FILLED_ANSWERS[`${req.method} ${path}`] : undefined
  const answer = filled ?? ANSWERS[`${req.method} ${path}`]
  if (!answer || !(req.headers.authorization || url.pathname.endsWith('/auth/login'))) return infoStoreUpstream(req, res, url)
  sendJson(res, answer(url.searchParams))
}

/**
 * The cookies of the shopper once signed in at the store at `origin`, through the storefront's own route, with a cart that holds two products.
 * Asked of this machine by its number: only a browser knows that every `*.localhost` is here.
 */
async function sessionAt(origin: string) {
  const { hostname, port } = new URL(origin)
  const { statusCode, body, headers } = await requestAs(
    new URL('/api/_allauth/app/v1/auth/login', `http://127.0.0.1:${port}`),
    hostname,
    { 'content-type': 'application/json' },
    { method: 'POST', body: JSON.stringify({ email: 'shopper@example.com', password: 'a-test-password' }) },
  )
  if (statusCode !== 200) throw new Error(`The shopper was not signed in: ${statusCode} ${body}`)
  const session = (headers['set-cookie'] ?? []).map((cookie) => {
    const [pair, ...attributes] = cookie.split('; ')
    const [name, value] = [pair!.slice(0, pair!.indexOf('=')), pair!.slice(pair!.indexOf('=') + 1)]
    return { name, value, url: origin, httpOnly: attributes.includes('HttpOnly'), secure: attributes.includes('Secure') }
  })
  return [{ name: 'cart-id', value: CART.uuid, url: origin }, ...session]
}

/** Signs `visitor` in at the store at `origin`. */
export const signIn = async (visitor: BrowserContext, origin: string) => visitor.addCookies(await sessionAt(origin))

/** The shopper's cookies at the store at `origin`, for a request without a browser. */
export const shopperCookie = async (origin: string) => (await sessionAt(origin)).map(({ name, value }) => `${name}=${value}`).join('; ')
