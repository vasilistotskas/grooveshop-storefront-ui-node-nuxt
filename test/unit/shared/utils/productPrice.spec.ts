import { describe, expect, it } from 'vitest'
import {
  productAnnouncement,
  productCurrentPrice,
  shopperFinalPrice,
  shopperPricing,
} from '~~/shared/utils/productPrice'
import { makeProduct } from '~~/test/fixtures/product'

/**
 * A reduction may be announced only with the Omnibus prior price Django
 * froze (`priorPrice`); the markdown (`discountPercent`) is never one.
 */
const announced = makeProduct({
  price: 50,
  vatPercent: 24,
  discountPercent: 10,
  effectivePrice: 50,
  priorPrice: 62,
  announcedDiscountPercent: 19,
})

describe('productCurrentPrice', () => {
  it('is the effective price, which counts the unconditional promotions finalPrice ignores', () => {
    const product = makeProduct({ price: 50, vatPercent: 24, effectivePrice: 55 })

    expect(product.finalPrice).toBe(62)
    expect(productCurrentPrice(product)).toBe(55)
  })

  it('falls back to the final price until an effective price is recorded', () => {
    const product = makeProduct({ price: 50, vatPercent: 24, effectivePrice: null })

    expect(productCurrentPrice(product)).toBe(62)
  })

  it('keeps a search hit without a final price missing', () => {
    expect(productCurrentPrice({ finalPrice: null, effectivePrice: null })).toBeNull()
  })
})

describe('productAnnouncement', () => {
  it('announces the prior price and the percentage Django computed from it', () => {
    expect(productAnnouncement(announced)).toEqual({ priorPrice: 62, percent: 19 })
  })

  it('announces nothing for a markdown without a prior price', () => {
    const product = makeProduct({ price: 50, discountPercent: 10 })

    expect(product.finalPrice).toBe(57)
    expect(productAnnouncement(product)).toBeUndefined()
  })

  it('announces nothing when the percentage is absent, even with a prior price', () => {
    expect(productAnnouncement({ priorPrice: 62, announcedDiscountPercent: null })).toBeUndefined()
  })
})

describe('shopperFinalPrice', () => {
  it.each([true, false])('is the retail price without a wholesale one (promotions combine: %s)', (combine) => {
    expect(shopperFinalPrice(124, undefined, combine)).toBe(124)
  })

  it('is the wholesale price, as a number whatever its wire type', () => {
    expect(shopperFinalPrice(124, { finalPrice: '90.00' as unknown as number }, false)).toBe(90)
    expect(shopperFinalPrice(124, { finalPrice: '90.00' as unknown as number }, true)).toBe(90)
  })

  it('is the wholesale price above a promoted retail one, unless promotions combine with it', () => {
    expect(shopperFinalPrice(11.16, { finalPrice: 11.78 }, false)).toBe(11.78)
    expect(shopperFinalPrice(11.16, { finalPrice: 11.78 }, true)).toBe(11.16)
  })

  it('keeps a missing retail price missing', () => {
    expect(shopperFinalPrice(null, undefined, false)).toBeNull()
    expect(shopperFinalPrice(null, { finalPrice: 40 }, false)).toBeNull()
  })
})

describe('shopperPricing', () => {
  it('strikes the prior price of an announced reduction', () => {
    expect(shopperPricing(announced, undefined, false)).toEqual({
      price: 50,
      wasPrice: 62,
      announcement: { priorPrice: 62, percent: 19 },
    })
  })

  it('strikes nothing on a markdown that has no prior price', () => {
    const product = makeProduct({ price: 50, vatPercent: 24, discountPercent: 10 })

    expect(shopperPricing(product, undefined, false)).toEqual({ price: 57, wasPrice: undefined, announcement: undefined })
  })

  it('strikes the retail price, never the prior one, above a lower wholesale price', () => {
    expect(shopperPricing(announced, { finalPrice: 40 }, false)).toEqual({ price: 40, wasPrice: 50, announcement: undefined })
  })

  it('strikes and announces nothing beside a wholesale price above the promoted one', () => {
    expect(shopperPricing(announced, { finalPrice: 55 }, false)).toEqual({ price: 55, wasPrice: undefined, announcement: undefined })
  })

  it('strikes and announces nothing beside a wholesale price equal to the retail one', () => {
    expect(shopperPricing(announced, { finalPrice: 50 }, false)).toEqual({ price: 50, wasPrice: undefined, announcement: undefined })
  })

  it('announces the reduction at an equal wholesale price where promotions combine with it', () => {
    expect(shopperPricing(announced, { finalPrice: 50 }, true)).toEqual({
      price: 50,
      wasPrice: 62,
      announcement: { priorPrice: 62, percent: 19 },
    })
  })
})
