import { describe, expect, it } from 'vitest'
import { makeShippingPolicyRow } from '~~/test/fixtures/shippingPolicy'
import { LEGAL_WITHDRAWAL_DAYS, merchantReturnPolicySchema, returnFees, returnWindowDays, shippingServicesSchema, withdrawalPeriodDays } from '~/utils/organizationPolicies'

describe('shippingServicesSchema', () => {
  it('is one service per carrier and kind, a locker as a collection point', () => {
    const services = shippingServicesSchema([
      makeShippingPolicyRow({ kind: 'home_delivery' }),
      makeShippingPolicyRow({ kind: 'pickup_point' }),
      makeShippingPolicyRow({ kind: 'pickup_point', providerCode: 'boxnow', providerName: 'BOX NOW', price: 1.99 }),
    ])

    expect(services.map(s => [s.name, s.fulfillmentType])).toEqual([
      ['ACS Courier', 'https://schema.org/FulfillmentTypeDelivery'],
      ['ACS Courier', 'https://schema.org/FulfillmentTypeCollectionPoint'],
      ['BOX NOW', 'https://schema.org/FulfillmentTypeCollectionPoint'],
    ])
  })

  it('prices each country, and a free-shipping threshold as a second, zero-rate condition', () => {
    const [service] = shippingServicesSchema([
      makeShippingPolicyRow({ countryCode: 'GR', freeShippingThreshold: 40 }),
      makeShippingPolicyRow({ countryCode: 'CY', price: 9.5 }),
    ])

    expect(service!.shippingConditions.map(c => [
      c.shippingDestination.addressCountry,
      c.shippingRate.value,
      'orderValue' in c ? c.orderValue.minValue : null,
    ])).toEqual([
      ['GR', 2.99, null],
      ['GR', 0, 40],
      ['CY', 9.5, null],
    ])
  })

  it('states a transit time only from the delivery days the store recorded', () => {
    const [service] = shippingServicesSchema([
      makeShippingPolicyRow({ countryCode: 'GR', deliveryDaysMin: 1, deliveryDaysMax: 3 }),
      makeShippingPolicyRow({ countryCode: 'CY', deliveryDaysMin: null, deliveryDaysMax: 5 }),
      makeShippingPolicyRow({ countryCode: 'BG' }),
    ])

    expect(service!.shippingConditions.map(c => c.transitTime?.duration)).toEqual([
      { '@type': 'QuantitativeValue', 'minValue': 1, 'maxValue': 3, 'unitCode': 'DAY' },
      { '@type': 'QuantitativeValue', 'minValue': 5, 'maxValue': 5, 'unitCode': 'DAY' },
      undefined,
    ])
  })

  // A destination without `addressRegion` is the whole country, and Google
  // reads regions only as ISO 3166-2 codes in three countries: a regional
  // rate stated that way would promise its price everywhere.
  it('states only the rows that cover a whole country', () => {
    const services = shippingServicesSchema([
      makeShippingPolicyRow({ kind: 'pickup_point', price: 1.99 }),
      makeShippingPolicyRow({ price: 3.5, regionCodes: ['GR-I'] }),
      makeShippingPolicyRow({ countryCode: 'CY', price: 9.5 }),
    ])

    expect(services.map(s => [s.fulfillmentType, s.shippingConditions.map(c => [c.shippingDestination.addressCountry, c.shippingRate.value])])).toEqual([
      ['https://schema.org/FulfillmentTypeCollectionPoint', [['GR', 1.99]]],
      ['https://schema.org/FulfillmentTypeDelivery', [['CY', 9.5]]],
    ])
  })

  it('is nothing for a store that ships with nothing', () => {
    expect(shippingServicesSchema([])).toEqual([])
  })
})

describe('merchantReturnPolicySchema', () => {
  const LINK = 'https://store.test/return-policy'
  const unstated = { link: LINK, windowDays: null, fees: null, countries: ['GR', 'CY'] }

  it('links the store\'s own return policy page while the store states no terms', () => {
    expect(merchantReturnPolicySchema(unstated)).toEqual({
      '@type': 'MerchantReturnPolicy',
      'merchantReturnLink': LINK,
    })
  })

  it('states the window and who pays, for every country the store ships to, beside the link', () => {
    expect(merchantReturnPolicySchema({ ...unstated, windowDays: 14, fees: 'customer' })).toEqual({
      '@type': 'MerchantReturnPolicy',
      'applicableCountry': ['GR', 'CY'],
      'returnPolicyCategory': 'https://schema.org/MerchantReturnFiniteReturnWindow',
      'merchantReturnDays': 14,
      'returnFees': 'https://schema.org/ReturnFeesCustomerResponsibility',
      'merchantReturnLink': LINK,
    })
  })

  it('states a free return as one', () => {
    expect(merchantReturnPolicySchema({ ...unstated, windowDays: 30, fees: 'free' })?.returnFees)
      .toBe('https://schema.org/FreeReturn')
  })

  it('says nothing of fees the store has not stated', () => {
    expect(merchantReturnPolicySchema({ ...unstated, windowDays: 14 })).not.toHaveProperty('returnFees')
  })

  it('states the terms without a page to link to', () => {
    expect(merchantReturnPolicySchema({ ...unstated, link: undefined, windowDays: 14 })).toEqual({
      '@type': 'MerchantReturnPolicy',
      'applicableCountry': ['GR', 'CY'],
      'returnPolicyCategory': 'https://schema.org/MerchantReturnFiniteReturnWindow',
      'merchantReturnDays': 14,
    })
  })

  it('states no terms for a store that ships nowhere: they name no country', () => {
    expect(merchantReturnPolicySchema({ ...unstated, windowDays: 14, countries: [] })).toEqual({
      '@type': 'MerchantReturnPolicy',
      'merchantReturnLink': LINK,
    })
  })

  it('is nothing for a store with neither a published page nor terms', () => {
    expect(merchantReturnPolicySchema({ ...unstated, link: undefined })).toBeUndefined()
  })
})

describe('withdrawalPeriodDays', () => {
  it('is the legal fourteen days, however short or unstated the store\'s return window', () => {
    expect(LEGAL_WITHDRAWAL_DAYS).toBe(14)
    expect([0, 7, 13, 14].map(withdrawalPeriodDays)).toEqual([14, 14, 14, 14])
  })

  it('is lengthened by a longer return window, never shortened', () => {
    expect([15, 30, 60].map(withdrawalPeriodDays)).toEqual([15, 30, 60])
  })
})

describe('returnWindowDays', () => {
  it('reads the days the store states', () => {
    expect(returnWindowDays(14)).toBe(14)
  })

  it('is null for not stated (0) or unreadable', () => {
    expect([0, -3, undefined].map(returnWindowDays)).toEqual([null, null, null])
  })
})

describe('returnFees', () => {
  it('reads the two terms a store can state', () => {
    expect(returnFees('free')).toBe('free')
    expect(returnFees('customer')).toBe('customer')
  })

  it('is null when the store has not said', () => {
    expect(returnFees('')).toBeNull()
    expect(returnFees(undefined)).toBeNull()
  })
})
