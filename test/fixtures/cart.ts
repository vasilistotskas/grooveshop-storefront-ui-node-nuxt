import type { Cart, CartItem, CartLineLimitError } from '~~/shared/openapi/types.gen'
import type { ProductOverrides } from './product'
import { cents, FIXTURE_TIMESTAMP, fixtureUuid, makePricePerUnit, makeProduct } from './product'

/** A cart line's overrides; `product` is itself a `makeProduct` override. */
export type CartItemOverrides = Partial<Omit<CartItem, 'product'>> & {
  product?: ProductOverrides
}

/** What Django answers with a 400 when a product no longer fits in the cart (`cart.limits.CartLineLimit`). */
export const CART_FULL: CartLineLimitError = { detail: 'Το καλάθι σου χωράει έως 100 διαφορετικά προϊόντα.', code: 'cart_line_limit', limit: 100 }

/** A cart's overrides; each of `items` is a `makeCartItem` override. */
export type CartOverrides = Partial<Omit<Cart, 'items'>> & {
  items?: CartItemOverrides[]
}

/**
 * A `CartItem` as Django serialises it, valid against the generated
 * `zCartItem` (proved by `test/unit/fixtures/cart.spec.ts`).
 *
 * Defaults: id 1, quantity 1 of `makeProduct()`, in cart 1. The line's
 * money fields are the product's, and the totals are quantity times the
 * unit values — as `src/cart/models/item.py` computes them for a retail
 * (non-B2B) cart. `weightInfo` follows the product's weight. The store
 * sells the product, and the cart can have all that the product has in stock
 * (`StockReservations.units_for_cart`, with nothing held elsewhere). `uuid`
 * follows `id`. An explicit override of a derived field wins.
 *
 * ```ts
 * makeCartItem({ quantity: 3, availableQuantity: 2 }) // fewer than it asks for
 * ```
 */
export function makeCartItem(overrides: CartItemOverrides = {}): CartItem {
  const { product: productOverrides, ...rest } = overrides
  const product = makeProduct(productOverrides)
  const id = rest.id ?? 1
  const quantity = rest.quantity ?? 1
  const unitWeight = product.weight?.value ?? 0
  const discountPercent = productOverrides?.discountPercent ?? 0
  const discountValue = cents((product.price * discountPercent) / 100)

  return {
    id,
    cartId: fixtureUuid(2, 1),
    product,
    quantity,
    isPurchasable: true,
    availableQuantity: product.stock,
    weightInfo: {
      unitWeight,
      totalWeight: unitWeight * quantity,
      weightUnit: product.weight?.unit ?? 'g',
    },
    price: product.price,
    finalPrice: product.finalPrice,
    discountValue,
    priceSavePercent: product.price > 0 ? (discountValue / product.price) * 100 : 0,
    discountPercent,
    vatPercent: product.vatPercent,
    vatValue: product.vatValue,
    totalPrice: cents(product.finalPrice * quantity),
    totalDiscountValue: cents(discountValue * quantity),
    createdAt: FIXTURE_TIMESTAMP,
    updatedAt: FIXTURE_TIMESTAMP,
    uuid: fixtureUuid(3, id),
    // The line's own price for one unit, which a wholesale price or a promotion
    // parts from its product's. It strikes no price, so it has none from before.
    ...(product.pricePerUnit && { pricePerUnit: makePricePerUnit(rest.finalPrice ?? product.finalPrice, product.pricePerUnit) }),
    ...rest,
  }
}

/**
 * A `Cart` (the `/api/cart` payload) valid against the generated
 * `zCart` (proved by `test/unit/fixtures/cart.spec.ts`).
 *
 * Defaults: cart 1 in EUR holding one `makeCartItem()`, no promotions,
 * no coupons, no route to free shipping (`freeShippingProgress: null`;
 * build one with `makeFreeShippingProgress`), retail pricing
 * (`b2bPricing: null`).
 * `makeCart({ items: [] })` is an empty cart. Every item's `cartId` is
 * this cart's `uuid` unless the item says otherwise.
 *
 * The totals — `totalPrice`, `totalDiscountValue`, `totalVatValue`,
 * `totalItems`, `totalItemsUnique`, `totalWeightGrams` (item weights
 * taken as grams, the fixture default) — are sums over the items, as
 * `src/cart/models/cart.py` computes them, so a spec that changes an item's
 * quantity gets a consistent cart. Promotion fields do NOT reduce
 * `totalPrice`: Django reports the promotion discount separately in
 * `promotionDiscount`. `payableTotal` and `freeThresholdValue` are what Django derives, the
 * products after those discounts (`OrderService.threshold_value`), so
 * a spec that sets a discount gets a consistent threshold value. An
 * explicit override wins.
 *
 * ```ts
 * makeCart({ items: [{ id: 1 }, { id: 2, product: { id: 2 }, availableQuantity: 0 }] })
 * ```
 */
export function makeCart(overrides: CartOverrides = {}): Cart {
  const { items: itemOverrides = [{}], ...rest } = overrides
  const id = rest.id ?? 1
  const uuid = rest.uuid ?? fixtureUuid(2, id)
  const items = itemOverrides.map(item => makeCartItem({ cartId: uuid, ...item }))
  const sum = (pick: (item: CartItem) => number) =>
    cents(items.reduce((total, item) => total + pick(item), 0))

  const cart: Cart = {
    id,
    user: null,
    uuid,
    items,
    totalPrice: sum(item => item.totalPrice),
    totalDiscountValue: sum(item => item.totalDiscountValue),
    totalVatValue: sum(item => item.vatValue * (item.quantity ?? 0)),
    totalItems: items.reduce((total, item) => total + (item.quantity ?? 0), 0),
    totalItemsUnique: items.length,
    totalWeightGrams: Math.round(sum(item => item.weightInfo.totalWeight)),
    currency: 'EUR',
    mergeWarning: null,
    promotionDiscount: 0,
    payableTotal: 0,
    freeThresholdValue: 0,
    appliedPromotions: [],
    promotionFreeShipping: false,
    freeShippingProgress: null,
    appliedCouponCodes: [],
    appliedCoupons: [],
    checkoutReminderRequested: false,
    promotionGiftItems: [],
    promotionNearMiss: [],
    b2bPricing: null,
    createdAt: FIXTURE_TIMESTAMP,
    updatedAt: FIXTURE_TIMESTAMP,
    lastActivity: FIXTURE_TIMESTAMP,
    ...rest,
  }
  // Django's one rule (``threshold_value``): the products after the
  // offers, the figure both fields carry.
  const payable = cents(Math.max(0, cart.totalPrice - cart.promotionDiscount))
  return {
    ...cart,
    payableTotal: rest.payableTotal ?? payable,
    freeThresholdValue: rest.freeThresholdValue ?? payable,
  }
}

/**
 * A cart's `freeShippingProgress` as Django sends it: by default a
 * carrier's 50,00 € threshold in GR, 30,01 € to go (the staging webside
 * cart of 2026-10-28), so `progress` is 19,99 / 50 by Django's rule
 * (four places, half up). Override what the spec is about.
 */
export function makeFreeShippingProgress(
  overrides: Partial<NonNullable<Cart['freeShippingProgress']>> = {},
): NonNullable<Cart['freeShippingProgress']> {
  return {
    free: false,
    source: 'threshold',
    remainingAmount: 30.01,
    remainingQuantity: null,
    threshold: 50,
    progress: 0.3998,
    countryCode: 'GR',
    ...overrides,
  }
}
