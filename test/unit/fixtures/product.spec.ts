import { describe, expect, it } from 'vitest'

import { zPaginatedProductAlertList, zProduct, zProductAlert, zProductCard, zProductCategory, zProductReview, zPricePerUnit, zReviewAnswer } from '~~/shared/openapi/zod.gen'
import { FIXTURE_TIMESTAMP, makeProduct, makeProductAlert, makeProductAlertPage, makeProductCard, makeProductCategory, makeProductReview, makePricePerUnit, makeReviewAnswer } from '~~/test/fixtures/product'
import { problems } from '~~/test/unit/fixtures/strictSchema'

/**
 * `makeProduct` is the product every storefront spec builds on, and the
 * cart fixtures nest it. If it drifts from the generated schema, specs
 * keep passing against a payload Django can no longer send — so it is
 * parsed here, strictly (an unknown key is a renamed field), and the
 * failure names the field.
 */
describe('makeProduct', () => {
  it('builds a default product that parses through zProduct', () => {
    expect(problems(zProduct, makeProduct())).toEqual([])
  })

  it('derives the money fields from price, discount and VAT the way Django does', () => {
    const product = makeProduct({ price: 100, discountPercent: 10, vatPercent: 24 })

    expect(problems(zProduct, product)).toEqual([])
    expect(product).toMatchObject({
      price: 100,
      vatValue: 24,
      finalPrice: 114,
    })
  })

  it('keys uuid and slug off the id so two products never collide', () => {
    const first = makeProduct({ id: 1 })
    const second = makeProduct({ id: 2 })

    expect(problems(zProduct, second)).toEqual([])
    expect(second.uuid).not.toBe(first.uuid)
    expect(second.slug).not.toBe(first.slug)
  })

  it('lets an explicit override of a derived field win', () => {
    expect(makeProduct({ price: 100, finalPrice: 1 }).finalPrice).toBe(1)
  })

  // Product.category is SET_NULL: deleting a category, or saving a product
  // without one in the admin, leaves `category: null` on every nested product.
  it('carries a product without a category, as Django serves one', () => {
    expect(problems(zProduct, makeProduct({ category: null }))).toEqual([])
  })
})

describe('makeProductCard', () => {
  it('builds a default card that parses through zProductCard', () => {
    expect(problems(zProductCard, makeProductCard())).toEqual([])
  })

  it('carries a product without a category, as the list serves it', () => {
    expect(problems(zProductCard, makeProductCard({ category: null }))).toEqual([])
  })

  it('carries none of what the list dropped', () => {
    const card = makeProductCard()

    for (const dropped of ['price', 'attributes', 'imagePaths', 'variantGroup', 'vatPercent', 'viewCount']) {
      expect(card).not.toHaveProperty(dropped)
    }
  })

  it('keys uuid off the id so two cards never collide', () => {
    expect(makeProductCard({ id: 2 }).uuid).not.toBe(makeProductCard().uuid)
  })
})

describe('makeProductReview', () => {
  it('builds a default review that parses through zProductReview', () => {
    expect(problems(zProductReview, makeProductReview())).toEqual([])
  })

  it('keys uuid off the id so two reviews never collide', () => {
    expect(makeProductReview({ id: 2 }).uuid).not.toBe(makeProductReview().uuid)
  })
})

describe('makeReviewAnswer', () => {
  it('builds an answer that parses through zReviewAnswer, alone and on its review', () => {
    expect(problems(zReviewAnswer, makeReviewAnswer())).toEqual([])
    expect(problems(zProductReview, makeProductReview({ answer: makeReviewAnswer({ editedAt: FIXTURE_TIMESTAMP }) }))).toEqual([])
  })
})

describe('makeProductCategory', () => {
  it('builds a default category that parses through zProductCategory', () => {
    expect(problems(zProductCategory, makeProductCategory())).toEqual([])
  })

  it('keys slug and uuid off the id so two categories never collide', () => {
    const first = makeProductCategory({ id: 1 })
    const second = makeProductCategory({ id: 2 })

    expect(problems(zProductCategory, second)).toEqual([])
    expect(second.slug).not.toBe(first.slug)
    expect(second.uuid).not.toBe(first.uuid)
  })
})

describe('makeProductAlert', () => {
  it('builds an active alert that parses through zProductAlert', () => {
    expect(problems(zProductAlert, makeProductAlert())).toEqual([])
    expect(problems(zProductAlert, makeProductAlert({ id: 6, kind: 'price_drop', targetPrice: 15 }))).toEqual([])
  })

  it('builds a page of the alerts list that parses through zPaginatedProductAlertList', () => {
    const page = makeProductAlertPage([makeProductAlert()], 'https://api.example.com/api/v1/product/alert?page=2')

    expect(problems(zPaginatedProductAlertList, page)).toEqual([])
    expect(problems(zPaginatedProductAlertList, makeProductAlertPage([]))).toEqual([])
  })
})

describe('makePricePerUnit', () => {
  it('parses through zPricePerUnit, with and without a price before a reduction', () => {
    expect(problems(zPricePerUnit, makePricePerUnit(6))).toEqual([])
    expect(problems(zPricePerUnit, makePricePerUnit(6, { priorPrice: 7.5 }))).toEqual([])
  })

  it('works the amounts out as Django does', () => {
    expect(makePricePerUnit(6, { priorPrice: 7.5 })).toEqual({ amount: 8, priorAmount: 10, per: 'l', quantity: 750, unit: 'ml' })
    expect(makePricePerUnit(12.9, { quantity: 40, unit: 'wash' })).toEqual({ amount: 0.32, priorAmount: null, per: 'wash', quantity: 40, unit: 'wash' })
  })
})
