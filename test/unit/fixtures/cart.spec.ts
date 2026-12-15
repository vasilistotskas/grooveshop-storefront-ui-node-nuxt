import { describe, expect, it } from 'vitest'

import { zCart, zCartItem } from '~~/shared/openapi/zod.gen'
import { makeCart, makeCartItem, makeFreeShippingProgress } from '~~/test/fixtures/cart'
import { problems } from '~~/test/unit/fixtures/strictSchema'

/**
 * The cart fixtures replace hand-built carts that were cast
 * `as unknown as Cart` and lacked `currency`, the line `price` /
 * `finalPrice` and `uuid`. Parsed strictly (an unknown key is a renamed
 * field) so the next schema change fails here, naming the field, rather
 * than as a cart spec passing against a payload Django cannot send.
 */
describe('makeCartItem', () => {
  it('builds a default line that parses through zCartItem', () => {
    expect(problems(zCartItem, makeCartItem())).toEqual([])
  })

  it('prices the line from its product and multiplies the totals by quantity', () => {
    const item = makeCartItem({ quantity: 3, product: { price: 10, vatPercent: 24 } })

    expect(problems(zCartItem, item)).toEqual([])
    expect(item).toMatchObject({
      price: 10,
      finalPrice: 12.4,
      vatValue: 2.4,
      totalPrice: 37.2,
      weightInfo: { unitWeight: 500, totalWeight: 1500, weightUnit: 'g' },
    })
  })
})

describe('makeCart', () => {
  it('builds a default cart that parses through zCart', () => {
    expect(problems(zCart, makeCart())).toEqual([])
  })

  it('parses with a free-shipping progress and a free-shipping teaser', () => {
    const cart = makeCart({
      freeShippingProgress: makeFreeShippingProgress({ source: 'promotion', remainingAmount: 19.01, threshold: 39 }),
      promotionNearMiss: [{ promotionId: 1, name: 'Δωρεάν αποστολή από 39€', remainingAmount: 19.01, remainingQuantity: null, rewardProducts: [], freeShipping: true }],
    })

    expect(problems(zCart, cart)).toEqual([])
  })

  it('parses as an empty cart', () => {
    const cart = makeCart({ items: [] })

    expect(problems(zCart, cart)).toEqual([])
    expect(cart).toMatchObject({ totalItems: 0, totalItemsUnique: 0, totalPrice: 0 })
  })

  it('sums its totals over the items and ties each item to the cart', () => {
    const cart = makeCart({
      id: 7,
      items: [
        { id: 1, quantity: 2, product: { id: 1, price: 10, vatPercent: 24 } },
        { id: 2, quantity: 1, product: { id: 2, price: 5, vatPercent: 0 } },
      ],
    })

    expect(problems(zCart, cart)).toEqual([])
    expect(cart).toMatchObject({
      totalItems: 3,
      totalItemsUnique: 2,
      totalPrice: 29.8,
      payableTotal: 29.8,
      totalVatValue: 4.8,
      totalWeightGrams: 1500,
    })
    expect(cart.items.map(item => item.cartId)).toEqual([cart.uuid, cart.uuid])
    expect(cart.items[0]!.uuid).not.toBe(cart.items[1]!.uuid)
  })

  it('carries payableTotal as a field Django sends rather than subtracting promotionDiscount', () => {
    const withoutOverride = makeCart({
      items: [{ id: 1, quantity: 1, product: { id: 1, price: 100, vatPercent: 0 } }],
      promotionDiscount: 20,
    })
    const withOverride = makeCart({
      items: [{ id: 1, quantity: 1, product: { id: 1, price: 100, vatPercent: 0 } }],
      promotionDiscount: 20,
      payableTotal: 73.5,
    })

    expect(problems(zCart, withoutOverride)).toEqual([])
    expect(problems(zCart, withOverride)).toEqual([])
    expect(withoutOverride.payableTotal).toBe(100)
    expect(withOverride.payableTotal).toBe(73.5)
  })
})
