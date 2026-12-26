import { describe, expect, it } from 'vitest'
import { productSchemaOrg } from '~/utils/productSchemaOrg'
import { makePricePerUnit, makeProduct, makeProductReview, makeReviewAnswer } from '~~/test/fixtures/product'

const base = {
  name: 'Powerbank',
  description: 'Φορητή μπαταρία',
  url: 'https://store.test/products/7/powerbank',
  imageUrls: ['https://assets.store.test/a.jpeg'],
  storeName: 'Store',
  currency: 'EUR',
  reviews: null,
  anonymousReviewer: 'Ανώνυμος',
  reviewComment: () => 'Πολύ καλό',
}

describe('productSchemaOrg', () => {
  // Merchant Center matches a page's offer to the feed's by this
  // identifier; the feed's g:id is the product id.
  it('identifies the product by its id, the feeds\' g:id', () => {
    const node = productSchemaOrg({ ...base, product: makeProduct({ id: 7 }) })

    expect(node.sku).toBe('7')
    expect(node.productID).toBe('7')
  })

  it('offers the current price and states no invented validity date', () => {
    const node = productSchemaOrg({ ...base, product: makeProduct({ id: 7, finalPrice: 39.58, effectivePrice: 39.58 }) })

    expect(node.offers.price).toBe('39.58')
    expect(node.offers.priceCurrency).toBe('EUR')
    expect(node.offers).not.toHaveProperty('priceValidUntil')
  })

  it('strikes through only an announced prior price', () => {
    const announced = productSchemaOrg({ ...base, product: makeProduct({ priorPrice: 49.48, announcedDiscountPercent: 20 }) })
    const plain = productSchemaOrg({ ...base, product: makeProduct({ priorPrice: null, announcedDiscountPercent: null }) })

    expect(announced.offers.priceSpecification?.[0]?.price).toBe('49.48')
    expect(plain.offers.priceSpecification).toBeUndefined()
  })

  // Google ignores the specification, and the quantity in it, beside an `offers.price`.
  it.each([
    ['ml', 'MLT', 'LTR'],
    ['g', 'GRM', 'KGM'],
    ['m2', 'MTK', 'MTK'],
    ['piece', 'ct', 'ct'],
  ] as const)('states the price once, with what a pack in %s holds and the unit it is compared by', (unit, unitCode, baseCode) => {
    const product = makeProduct({ finalPrice: 6, effectivePrice: 6, pricePerUnit: makePricePerUnit(6, { quantity: 750, unit }) })
    const { offers } = productSchemaOrg({ ...base, product })

    expect(offers.price).toBeUndefined()
    expect(offers.priceCurrency).toBeUndefined()
    // The price is the pack's, as Google has it: never the amount per unit.
    expect(offers.priceSpecification).toEqual([{
      '@type': 'UnitPriceSpecification',
      'price': '6.00',
      'priceCurrency': 'EUR',
      'validFrom': undefined,
      'referenceQuantity': {
        '@type': 'QuantitativeValue',
        'value': '750',
        unitCode,
        'valueReference': { '@type': 'QuantitativeValue', 'value': '1', 'unitCode': baseCode },
      },
    }])
  })

  it('puts the earlier price of a sale beside it, and the day the sale began on the price it holds for', () => {
    const startedAt = '2026-09-21T18:20:28+03:00'
    const product = makeProduct({ priorPrice: 80, announcedDiscountPercent: 22, reductionStartedAt: startedAt, pricePerUnit: makePricePerUnit(62, { priorPrice: 80 }) })
    const { offers } = productSchemaOrg({ ...base, product })

    expect(offers.price).toBeUndefined()
    expect(offers.validFrom).toBeUndefined()
    expect(offers.priceSpecification).toMatchObject([
      { price: '62.00', validFrom: startedAt, referenceQuantity: { value: '750' } },
      { priceType: 'https://schema.org/StrikethroughPrice', price: '80.00' },
    ])
    expect(offers.priceSpecification![0]).not.toHaveProperty('priceType')
    expect(offers.priceSpecification![1]).not.toHaveProperty('validFrom')
  })

  // It rounds a quantity to two decimals.
  it.each([
    [0.018, 'm3', '18', 'LTR', 'MTQ'],
    [0.755, 'kg', '755', 'GRM', 'KGM'],
    [1.005, 'l', '1005', 'MLT', 'LTR'],
    [1.234, 'm', '123.4', 'CMT', 'MTR'],
    [0.75, 'l', '0.75', 'LTR', 'LTR'],
    // No smaller metric unit of area is in Google's list: 1.49 is what it shows.
    [1.488, 'm2', '1.488', 'MTK', 'MTK'],
  ] as const)('says %d %s in a unit that two decimals keep right', (quantity, unit, value, unitCode, baseCode) => {
    const product = makeProduct({ pricePerUnit: makePricePerUnit(62, { quantity, unit }) })

    expect(productSchemaOrg({ ...base, product }).offers.priceSpecification![0]).toMatchObject({
      referenceQuantity: { value, unitCode, valueReference: { value: '1', unitCode: baseCode } },
    })
  })

  /** An offer with no unit pricing, as it always was. */
  const plainOffer = { price: '62.00', priceCurrency: 'EUR', priceSpecification: undefined }

  it.each([
    ['wash, a unit Google does not know', { quantity: 40, unit: 'wash' }],
    ['dose, a unit Google does not know', { quantity: 40, unit: 'dose' }],
    ['square metre, of an area Google would round to nothing', { quantity: 0.004, unit: 'm2' }],
  ] as const)('leaves out a price per %s', (_case, pack) => {
    const product = makeProduct({ pricePerUnit: makePricePerUnit(62, pack) })

    expect(productSchemaOrg({ ...base, product }).offers).toMatchObject(plainOffer)
  })

  it('keeps the offer of a product without a quantity byte for byte', () => {
    const startedAt = '2026-09-21T18:20:28+03:00'
    const offer = (overrides: Parameters<typeof makeProduct>[0]) => JSON.stringify(productSchemaOrg({ ...base, product: makeProduct(overrides) }).offers)
    const rest = '"availability":"https://schema.org/InStock","itemCondition":"https://schema.org/NewCondition","url":"https://store.test/products/7/powerbank","seller":{"@type":"Organization","name":"Store"}}'

    expect(offer({ pricePerUnit: null })).toBe(`{"@type":"Offer","price":"62.00","priceCurrency":"EUR",${rest}`)
    expect(offer({ priorPrice: 80, announcedDiscountPercent: 22, reductionStartedAt: startedAt })).toBe(
      `{"@type":"Offer","price":"62.00","priceCurrency":"EUR","priceSpecification":[{"@type":"UnitPriceSpecification","priceType":"https://schema.org/StrikethroughPrice","price":"80.00","priceCurrency":"EUR"}],"validFrom":"${startedAt}",${rest}`)
  })

  it('dates an announced sale price from when the reduction started', () => {
    const startedAt = '2026-09-21T18:20:28+03:00'
    const announced = productSchemaOrg({ ...base, product: makeProduct({ priorPrice: 49.48, announcedDiscountPercent: 20, reductionStartedAt: startedAt }) })
    const unannounced = productSchemaOrg({ ...base, product: makeProduct({ priorPrice: null, announcedDiscountPercent: null, reductionStartedAt: startedAt }) })

    expect(announced.offers.validFrom).toBe(startedAt)
    expect(unannounced.offers.validFrom).toBeUndefined()
  })

  it('reads availability from the stock', () => {
    expect(productSchemaOrg({ ...base, product: makeProduct({ stock: 0 }) }).offers.availability)
      .toBe('https://schema.org/OutOfStock')
    expect(productSchemaOrg({ ...base, product: makeProduct({ stock: 3 }) }).offers.availability)
      .toBe('https://schema.org/LimitedAvailability')
    expect(productSchemaOrg({ ...base, product: makeProduct({ stock: 40 }) }).offers.availability)
      .toBe('https://schema.org/InStock')
  })

  it('carries no rating or review with the store\'s reviews off', () => {
    const node = productSchemaOrg({ ...base, reviews: null, product: makeProduct({ reviewCount: 4, reviewAverage: 8 }) })

    expect(node.aggregateRating).toBeUndefined()
    expect(node.review).toBeUndefined()
  })

  it('rates and lists at most five reviews, an unnamed reviewer as the page calls them', () => {
    const reviews = Array.from({ length: 7 }, (_, i) => makeProductReview({ id: i + 1, rate: 8 }))
    reviews[0] = makeProductReview({ id: 1, rate: 8, user: undefined })
    const node = productSchemaOrg({ ...base, reviews, product: makeProduct({ reviewCount: 7, reviewAverage: 8 }) })

    expect(node.aggregateRating?.reviewCount).toBe(7)
    expect(node.review).toHaveLength(5)
    expect(node.review?.[0]?.author.name).toBe('Ανώνυμος')
    expect(node.review?.[0]?.reviewBody).toBe('Πολύ καλό')
  })

  it('states the store\'s answer as a comment on the review, and none where there is none', () => {
    const answer = { text: 'Ευχαριστούμε.', storeName: 'Volt', createdAt: '2026-12-25T10:00:00+02:00' }
    const reviews = [
      makeProductReview({ id: 1, answer: makeReviewAnswer(answer) }),
      makeProductReview({ id: 2, answer: makeReviewAnswer({ ...answer, language: 'en', editedAt: '2026-12-26T09:00:00+02:00' }) }),
      makeProductReview({ id: 3, answer: null }),
      makeProductReview({ id: 4 }),
    ]
    const node = productSchemaOrg({ ...base, reviews, product: makeProduct({ reviewCount: 4, reviewAverage: 8 }) })
    const comment = {
      '@type': 'Comment',
      'text': 'Ευχαριστούμε.',
      'author': { '@type': 'Organization', 'name': 'Volt' },
      'datePublished': '2026-12-25T10:00:00+02:00',
    }

    expect(node.review?.map(review => review.comment)).toEqual([
      { ...comment, inLanguage: 'el' },
      { ...comment, inLanguage: 'en', dateModified: '2026-12-26T09:00:00+02:00' },
      undefined,
      undefined,
    ])
  })

  it('omits an empty category and image list', () => {
    const node = productSchemaOrg({ ...base, imageUrls: [], category: '', product: makeProduct() })

    expect(node.image).toBeUndefined()
    expect(node.category).toBeUndefined()
  })

  it('states the weight in the unit code of its unit, and no weight for none', () => {
    const weighed = productSchemaOrg({ ...base, product: makeProduct({ weight: { unit: 'g', value: 105 } }) })
    const zero = productSchemaOrg({ ...base, product: makeProduct({ weight: { unit: 'kg', value: 0 } }) })
    const unset = productSchemaOrg({ ...base, product: makeProduct({ weight: null }) })

    expect(weighed.weight).toEqual({ '@type': 'QuantitativeValue', 'value': 105, 'unitCode': 'GRM' })
    expect(zero.weight).toBeUndefined()
    expect(unset.weight).toBeUndefined()
  })

  it('lists the specifications the page shows', () => {
    const attributes = [{ id: 1, attributeId: 1, attributeName: 'Χωρητικότητα', isVariant: false, schemaProperty: '' as const, attributeValueId: 1, value: '5000 mAh', createdAt: '2026-01-01T00:00:00Z' }]

    expect(productSchemaOrg({ ...base, product: makeProduct({ attributes }) }).additionalProperty)
      .toEqual([{ '@type': 'PropertyValue', 'name': 'Χωρητικότητα', 'value': '5000 mAh' }])
    expect(productSchemaOrg({ ...base, product: makeProduct({ attributes: [] }) }).additionalProperty).toBeUndefined()
  })

  it('states a standard property as the Product\'s own, not as a specification', () => {
    const attribute = { id: 1, attributeId: 1, isVariant: true, attributeValueId: 1, createdAt: '2026-01-01T00:00:00Z' }
    const node = productSchemaOrg({ ...base, product: makeProduct({ attributes: [
      { ...attribute, attributeName: 'Χρώμα', schemaProperty: 'color', value: 'Μαύρο' },
      { ...attribute, attributeName: 'Ηλικία', schemaProperty: 'suggestedAge', value: '3+' },
    ] }) })

    expect(node).toMatchObject({ color: 'Μαύρο' })
    expect(node.additionalProperty).toEqual([{ '@type': 'PropertyValue', 'name': 'Ηλικία', 'value': '3+' }])
  })

  it('links a variant to its group and the other variants\' pages', () => {
    const node = productSchemaOrg({
      ...base,
      product: makeProduct({ brandName: 'Anker' }),
      variantGroup: { id: 4, name: 'Mini Power Bank', variesBy: ['color'], variantPaths: ['/products/3/white'] },
    })

    expect(node.isVariantOf).toEqual({
      '@type': 'ProductGroup',
      'name': 'Mini Power Bank',
      'productGroupID': '4',
      'brand': { '@type': 'Brand', 'name': 'Anker' },
      'variesBy': ['color'],
      'hasVariant': [{ url: '/products/3/white' }],
    })
  })

  it('states the identifiers the store entered, and none it did not', () => {
    const entered = productSchemaOrg({ ...base, product: makeProduct({ gtin: '5901234123457', mpn: 'WS-20' }) })
    const none = productSchemaOrg({ ...base, product: makeProduct({ gtin: '', mpn: '' }) })

    expect(entered).toMatchObject({ gtin: '5901234123457', mpn: 'WS-20' })
    expect(none.gtin).toBeUndefined()
    expect(none.mpn).toBeUndefined()
  })

  it('names no group for a product without one', () => {
    expect(productSchemaOrg({ ...base, product: makeProduct() }).isVariantOf).toBeUndefined()
  })

  it('names the product\'s own brand, else the store', () => {
    expect(productSchemaOrg({ ...base, product: makeProduct({ brandName: 'Anker' }) }).brand.name).toBe('Anker')
    expect(productSchemaOrg({ ...base, product: makeProduct({ brandName: null }) }).brand.name).toBe('Store')
  })
})
