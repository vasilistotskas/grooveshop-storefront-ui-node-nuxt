import { describe, expect, it } from 'vitest'

import { zProductPromotion, zPublicPromotion } from '~~/shared/openapi/zod.gen'
import { makeProductPromotion, makePromotion } from '~~/test/fixtures/promotion'
import { makePricePerUnit } from '~~/test/fixtures/product'
import { problems } from '~~/test/unit/fixtures/strictSchema'

/** Parsed strictly, so a renamed field fails here rather than in a spec passing against a payload Django cannot send. */
describe('promotion fixtures', () => {
  it('makePromotion parses strictly', () => {
    expect(problems(zPublicPromotion, makePromotion())).toEqual([])
  })

  it('makePromotion parses strictly as an automatic fixed-amount offer', () => {
    const automatic = makePromotion({ trigger: 'AUTOMATIC', code: null, benefitType: 'FIXED_AMOUNT', benefitValue: 5 })

    expect(problems(zPublicPromotion, automatic)).toEqual([])
  })

  it('makeProductPromotion parses strictly, with and without its prices', () => {
    const priced = makeProductPromotion({ minQuantity: null, standing: 'PRICE', price: 9.92, priorPrice: 12.4, announcedDiscountPercent: 20, pricePerUnit: makePricePerUnit(9.92, { priorPrice: 12.4 }) })

    expect(problems(zProductPromotion, makeProductPromotion())).toEqual([])
    expect(problems(zProductPromotion, priced)).toEqual([])
  })
})
