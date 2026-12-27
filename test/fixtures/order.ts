import type { AnalyticsPurchase, Order, OrderDetail, OrderItemDetail } from '~~/shared/openapi/types.gen'
import { FIXTURE_TIMESTAMP, fixtureUuid, makeProduct } from './product'

/**
 * An `OrderDetail` as Django serialises it, valid against the generated
 * `zOrderDetail` (proved by `test/unit/fixtures/order.spec.ts`).
 *
 * Defaults: order 1 for Maria Papadopoulou in Athens, retail, no items,
 * PENDING, unpaid, delivered outside any carrier (the legacy shape), earning
 * no points, a free cash-on-delivery pay way (id 1, like
 * `makePayWay()`), nothing discounted, no shipment, no agent checkout, EUR. `uuid` follows
 * `id`. The money fields are all 0 and are NOT derived from each other —
 * a spec that shows totals sets the ones it reads.
 */
export function makeOrder(overrides: Partial<OrderDetail> = {}): OrderDetail {
  const id = overrides.id ?? 1

  return {
    id,
    user: null,
    country: 'GR',
    region: 'GR-I',
    street: 'Ερμού',
    streetNumber: '12',
    payWay: 1,
    status: 'PENDING',
    statusDisplay: 'Σε αναμονή',
    statusUpdatedAt: null,
    firstName: 'Maria',
    lastName: 'Papadopoulou',
    email: 'maria@example.com',
    zipcode: '10563',
    city: 'Αθήνα',
    phone: '+306912345678',
    amountDue: 0,
    items: [],
    shippingPrice: 0,
    paymentMethodFee: 0,
    billingVatId: '',
    billingCountry: '',
    billingCompanyName: '',
    billingTaxOffice: '',
    billingActivity: '',
    billingStreet: '',
    billingStreetNumber: '',
    billingCity: '',
    billingZipcode: '',
    createdAt: FIXTURE_TIMESTAMP,
    updatedAt: FIXTURE_TIMESTAMP,
    uuid: fixtureUuid(6, id),
    totalPriceItems: 0,
    totalPriceExtra: 0,
    discountAmount: 0,
    loyaltyDiscount: 0,
    giftCardAmount: 0,
    fullAddress: 'Ερμού 12, 10563 Αθήνα',
    paymentStatus: 'PENDING',
    paymentStatusDisplay: 'Σε αναμονή',
    payWayKey: 'PAY_ON_DELIVERY',
    isOnlinePayment: false,
    isCollectedOnDelivery: true,
    deliveryMethod: { providerCode: null, providerName: null, kind: 'home_delivery' },
    canBeCanceled: true,
    isPaid: false,
    attribution: null,
    orderTimeline: [],
    pricingBreakdown: {},
    // Django's GA4 figures for an order with no lines.
    analyticsPurchase: { currency: 'EUR', value: 0, tax: 0, shipping: 0, items: [] },
    trackingNumber: '',
    trackingDetails: null,
    hasInvoice: false,
    hasSpecimenReceipt: false,
    boxnowShipment: null,
    acsShipment: null,
    shipment: null,
    shipmentProviderCode: null,
    loyaltyPointsToEarn: 0,
    cancellation: null,
    appliedCouponCodes: [],
    customerFullName: 'Maria Papadopoulou',
    isCompleted: false,
    isCanceled: false,
    metaEventIds: {},
    currency: 'EUR',
    isFirstOrder: false,
    paymentHoldExpiresAt: null,
    paymentDecidedBy: null,
    paymentAwaitsReview: false,
    agentCheckout: null,
    ...overrides,
  }
}

/**
 * Django's purchase figures for GA4 (`OrderDetail.analyticsPurchase`), valid
 * against `zAnalyticsPurchase` (proved by `test/unit/fixtures/order.spec.ts`).
 *
 * Defaults: one keyboard at 39.00 with 3.00 shipping, both at 24% VAT, in
 * Django's figures: net of VAT and discounted, VAT in `tax`, shipping net.
 */
export function makeAnalyticsPurchase(overrides: Partial<AnalyticsPurchase> = {}): AnalyticsPurchase {
  return {
    currency: 'EUR',
    value: 31.45,
    tax: 8.13,
    shipping: 2.42,
    items: [{ itemId: '1', itemName: 'Πληκτρολόγιο', quantity: 1, price: 31.45 }],
    ...overrides,
  }
}

/**
 * An `Order` — the account order LIST serializer, a different shape
 * from `OrderDetail` (it carries the raw address and document fields,
 * none of the shipment, timeline or pricing ones) — valid against the
 * generated `zOrder` (proved by `test/unit/fixtures/order.spec.ts`).
 *
 * Defaults match `makeOrder()`: order 1, PENDING, unpaid, cancellable,
 * free cash on delivery, no items, all money 0 and not derived from
 * each other. `uuid` follows `id` (same scope as `makeOrder`, so an
 * order's list and detail rows agree).
 */
export function makeOrderListItem(overrides: Partial<Order> = {}): Order {
  const id = overrides.id ?? 1

  return {
    id,
    user: null,
    country: 'GR',
    region: 'GR-I',
    floor: '',
    locationType: '',
    street: 'Ερμού',
    streetNumber: '12',
    payWay: 1,
    status: 'PENDING',
    statusDisplay: 'Σε αναμονή',
    statusUpdatedAt: null,
    firstName: 'Maria',
    lastName: 'Papadopoulou',
    email: 'maria@example.com',
    zipcode: '10563',
    city: 'Αθήνα',
    phone: '+306912345678',
    customerNotes: '',
    amountDue: 0,
    items: [],
    shippingPrice: 0,
    paymentMethodFee: 0,
    documentType: 'RECEIPT',
    billingVatId: '',
    billingCountry: '',
    billingCompanyName: '',
    billingTaxOffice: '',
    billingActivity: '',
    billingStreet: '',
    billingStreetNumber: '',
    billingCity: '',
    billingZipcode: '',
    createdAt: FIXTURE_TIMESTAMP,
    updatedAt: FIXTURE_TIMESTAMP,
    uuid: fixtureUuid(6, id),
    totalPriceItems: 0,
    totalPriceExtra: 0,
    discountAmount: 0,
    loyaltyDiscount: 0,
    giftCardAmount: 0,
    fullAddress: 'Ερμού 12, 10563 Αθήνα',
    paymentId: null,
    paymentStatus: 'PENDING',
    paymentStatusDisplay: 'Σε αναμονή',
    paymentMethod: '',
    payWayKey: 'PAY_ON_DELIVERY',
    isOnlinePayment: false,
    isCollectedOnDelivery: true,
    deliveryMethod: { providerCode: null, providerName: null, kind: 'home_delivery' },
    canBeCanceled: true,
    isPaid: false,
    attribution: null,
    ...overrides,
  }
}

/**
 * One line of an order (`OrderItemDetail`), valid against the generated
 * `zOrderItemDetail` (proved by `test/unit/fixtures/order.spec.ts`).
 *
 * Defaults: line 1 of order 1, one unit of `makeProduct({ id })` at
 * 20 EUR, nothing refunded, sold under the name `Προϊόν <id>` and SKU
 * `SKU-<id>` (the snapshot the line keeps, not the live product). `uuid`
 * follows `id`. Like the order's money
 * fields, the line's are NOT derived from each other.
 */
export function makeOrderItem(overrides: Partial<OrderItemDetail> = {}): OrderItemDetail {
  const id = overrides.id ?? 1

  return {
    id,
    uuid: fixtureUuid(27, id),
    order: 1,
    product: makeProduct({ id }),
    productName: `Προϊόν ${id}`,
    sku: `SKU-${id}`,
    price: 20,
    quantity: 1,
    isRefunded: false,
    refundedQuantity: 0,
    netQuantity: 1,
    totalPrice: 20,
    createdAt: FIXTURE_TIMESTAMP,
    updatedAt: FIXTURE_TIMESTAMP,
    originalQuantity: null,
    refundedAmount: 0,
    netPrice: 20,
    sortOrder: null,
    notes: '',
    ...overrides,
  }
}

/** What the checkout sends for a guest's order with home delivery (`POST /api/orders`). */
export const ORDER_REQUEST = {
  payWayId: 1,
  firstName: 'Maria',
  lastName: 'Papadopoulou',
  email: 'maria@example.com',
  street: 'Egnatias',
  streetNumber: '12',
  city: 'Thessaloniki',
  zipcode: '546 22',
  countryId: 'GR',
  phone: '+306900000000',
  termsAccepted: true,
  expectedTotal: { amount: 6300, currency: 'EUR' },
  expectedCartDigest: 'digest-of-the-cart',
  legalDocuments: [
    { slug: 'terms', contentHash: 'a'.repeat(64) },
    { slug: 'privacy', contentHash: 'b'.repeat(64) },
  ],
}
