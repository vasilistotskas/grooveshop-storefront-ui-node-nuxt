import { beforeEach, expect, it } from 'vitest'
import recommendationEvent from '~~/server/api/analytics/recommendation-event.post'
import forgetReminder from '~~/server/api/cart/checkout-reminder.delete'
import askReminder from '~~/server/api/cart/checkout-reminder.post'
import claimCart from '~~/server/api/cart/claim.post'
import removeCoupon from '~~/server/api/cart/coupon.delete'
import applyCoupon from '~~/server/api/cart/coupon.post'
import listCoupons from '~~/server/api/cart/coupons.get'
import emptyCart from '~~/server/api/cart/index.delete'
import readCart from '~~/server/api/cart/index.get'
import addToCart from '~~/server/api/cart/items/index.post'
import removeLine from '~~/server/api/cart/items/[id]/index.delete'
import changeLine from '~~/server/api/cart/items/[id]/index.put'
import quoteCart from '~~/server/api/cart/quote.post'
import releaseStock from '~~/server/api/cart/release-reservations.post'
import reserveStock from '~~/server/api/cart/reserve-stock.post'
import checkGiftCard from '~~/server/api/giftcard/check.post'
import buyGiftCard from '~~/server/api/giftcard/purchase.post'
import productPoints from '~~/server/api/loyalty/product/[id]/points.get'
import cancelOrder from '~~/server/api/orders/[id]/cancel.post'
import payOrder from '~~/server/api/orders/[id]/create-checkout-session.post'
import orderInvoice from '~~/server/api/orders/[id]/invoice.get'
import orderSpecimen from '~~/server/api/orders/[id]/specimen.get'
import placeOrder from '~~/server/api/orders/index.post'
import orderByUuid from '~~/server/api/orders/uuid/[uuid].get'
import addAlert from '~~/server/api/products/alerts/index.post'
import cartShipping from '~~/server/api/shipping/cart.get'
import shippingOptions from '~~/server/api/shipping/options.get'
import { ORDER_REQUEST } from '~~/test/fixtures/order'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'
import { backend, callRoute, serveStore, testSession } from '~~/test/helpers/nitro'
import type { RouteHandler, RouteRequest } from '~~/test/helpers/nitro'

/**
 * A guest may ask these routes too, so Django answers a request without a token
 * as a guest's. One of a signed-in shopper whose session lost its token must not
 * reach it: it would get a guest's empty cart, or order as one. The rule is
 * `getAllAuthAccessToken`'s; `test/unit/source-rules/guest-or-signed-in.spec.ts`
 * fails a route that goes round it, or that takes it and is not tried here.
 */
const UUID = '6f1c1d8e-2a4b-4c3d-9e8f-0a1b2c3d4e5f'

const routes: Record<string, [handler: unknown, request: RouteRequest]> = {
  'reading the cart': [readCart, { route: '/api/cart' }],
  'emptying it': [emptyCart, { route: '/api/cart', method: 'DELETE' }],
  'adding to it': [addToCart, { route: '/api/cart/items', method: 'POST', body: { product: 1, quantity: 1 } }],
  'changing a line': [changeLine, { route: '/api/cart/items/:id', url: '/api/cart/items/1', method: 'PUT', body: { quantity: 2 } }],
  'removing a line': [removeLine, { route: '/api/cart/items/:id', url: '/api/cart/items/1', method: 'DELETE' }],
  'its coupons': [listCoupons, { route: '/api/cart/coupons' }],
  'a coupon': [applyCoupon, { route: '/api/cart/coupon', method: 'POST', body: { code: 'TEN' } }],
  'a coupon removed': [removeCoupon, { route: '/api/cart/coupon', method: 'DELETE' }],
  'a cart claimed': [claimCart, { route: '/api/cart/claim', method: 'POST', body: { uuid: UUID } }],
  'a reminder asked for': [askReminder, { route: '/api/cart/checkout-reminder', method: 'POST', body: { email: 'maria@example.com', consent: true } }],
  'a reminder taken back': [forgetReminder, { route: '/api/cart/checkout-reminder', method: 'DELETE' }],
  'the quote': [quoteCart, { route: '/api/cart/quote', method: 'POST', body: {} }],
  'stock held': [reserveStock, { route: '/api/cart/reserve-stock', method: 'POST' }],
  'stock let go': [releaseStock, { route: '/api/cart/release-reservations', method: 'POST', body: { reservationIds: [1] } }],
  'what shipping it costs': [cartShipping, { route: '/api/shipping/cart' }],
  'its delivery options': [shippingOptions, { route: '/api/shipping/options', url: '/api/shipping/options?countryCode=GR&orderValueAmount=10' }],
  'a suggestion shown': [recommendationEvent, { route: '/api/analytics/recommendation-event', method: 'POST', body: { surface: 'pdp', kind: 'impression', items: [] } }],
  'a product alert': [addAlert, { route: '/api/products/alerts', method: 'POST', body: {} }],
  'a product\'s points': [productPoints, { route: '/api/loyalty/product/:id/points', url: '/api/loyalty/product/1/points' }],
  'a gift card': [buyGiftCard, { route: '/api/giftcard/purchase', method: 'POST', body: {} }],
  'what a gift card pays of the cart': [checkGiftCard, { route: '/api/giftcard/check', method: 'POST', body: { code: 'GIFT', forCart: true } }],
  'placing the order': [placeOrder, { route: '/api/orders', method: 'POST', body: ORDER_REQUEST }],
  'an order': [orderByUuid, { route: '/api/orders/uuid/:uuid', url: `/api/orders/uuid/${UUID}` }],
  'its cancellation': [cancelOrder, { route: '/api/orders/:id/cancel', url: '/api/orders/1/cancel', method: 'POST', body: {} }],
  'its payment page': [payOrder, { route: '/api/orders/:id/create-checkout-session', url: '/api/orders/1/create-checkout-session', method: 'POST', body: {} }],
  'its invoice': [orderInvoice, { route: '/api/orders/:id/invoice', url: '/api/orders/1/invoice' }],
  'its specimen receipt': [orderSpecimen, { route: '/api/orders/:id/specimen', url: '/api/orders/1/specimen' }],
}

beforeEach(() => {
  serveStore(storeWithFeatures())
  testSession.set({ user: { id: 7 }, secure: { sessionToken: 'session-1' } })
})

it.each(Object.entries(routes))('%s is a 401 for a signed-in session that lost its token, cart or no cart', async (_what, [handler, request]) => {
  const statuses = []
  for (const headers of [{ cookie: `cart-id=${UUID}` }, undefined]) {
    statuses.push((await callRoute(handler as RouteHandler, { ...request, headers })).status)
  }

  expect(statuses).toEqual([401, 401])
  expect(backend.requests).toEqual([])
})
