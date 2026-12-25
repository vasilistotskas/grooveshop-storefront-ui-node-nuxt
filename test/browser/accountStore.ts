import type { IncomingMessage, ServerResponse } from 'node:http'
import type { BrowserContext } from 'playwright-core'
import { makeAllAuthSession, makeAuthenticator, makeEmailAddress, makeSessionResponse } from '../fixtures/allauth'
import { makeBlogPost } from '../fixtures/blog'
import { makeBusinessProfile } from '../fixtures/business'
import { makeCart } from '../fixtures/cart'
import { makeOrderListItem } from '../fixtures/order'
import { FIXTURE_TIMESTAMP, fixtureUuid, makeProductReview } from '../fixtures/product'
import { makeSummary } from '../fixtures/loyalty'
import { makeUserAddress, makeUserDetails } from '../fixtures/user'
import { sendJson } from '../helpers/e2e'
import type { ProductRetrieve } from '../../shared/openapi/types.gen'
import { listingStoreUpstream } from './listingStore'
import { PRODUCTS } from './productStore'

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

const ANSWERS: Record<string, () => unknown> = {
  'GET /cart': () => CART,
  'POST /cart/claim': () => ({ cart: CART, merged: false }),
  'POST /_allauth/app/v1/auth/login': () => ({ ...makeSessionResponse({ user: { id: USER_ID } }), meta: { is_authenticated: true, session_token: 'a-shopper', access_token: 'a-shopper' } }),
  'GET /_allauth/app/v1/auth/session': () => ({ ...makeSessionResponse({ user: { id: USER_ID } }), meta: { is_authenticated: true } }),
  'GET /_allauth/app/v1/account/email': () => ({ status: 200, data: [
    makeEmailAddress({ email: 'shopper@example.com', primary: true, verified: true }),
    makeEmailAddress({ email: 'work@example.com', primary: false, verified: true }),
    makeEmailAddress({ email: 'new@example.com', primary: false, verified: false }),
  ] }),
  'GET /_allauth/app/v1/account/authenticators': () => ({ status: 200, data: [makeAuthenticator('webauthn')] }),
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
  'GET /giftcard/mine': () => [],
  'POST /shipping/acs/address-validation': () => ({}),
  'GET /user/address': () => paged([1, 2].map(id => makeUserAddress({ id, isMain: id === 1 }))),
}

/** The signed-in shopper's reads, and for the rest the store's own. */
export function accountStoreUpstream(req: IncomingMessage, res: ServerResponse, url: URL): void {
  const answer = ANSWERS[`${req.method} ${url.pathname.replace('/api/v1', '')}`]
  if (!answer || !(req.headers.authorization || url.pathname.endsWith('/auth/login'))) return listingStoreUpstream(req, res, url)
  sendJson(res, answer())
}

/** Signs `visitor` in at the store at `origin`, through the storefront's own route, with a cart that holds two products. */
export async function signIn(visitor: BrowserContext, origin: string): Promise<void> {
  await visitor.addCookies([{ name: 'cart-id', value: CART.uuid, url: origin }])
  const response = await visitor.request.post(new URL('/api/_allauth/app/v1/auth/login', origin).href, { data: { email: 'shopper@example.com', password: 'a-test-password' } })
  if (!response.ok()) throw new Error(`The shopper was not signed in: ${response.status()} ${await response.text()}`)
}
