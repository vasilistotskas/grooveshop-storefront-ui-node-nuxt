import { describe, expect, it } from 'vitest'
import { deliveryByCountry } from '~/utils/deliveryLimits'
import type { CountryDelivery } from '~/utils/deliveryLimits'
import { makeRegion, makeShippingPolicyRow } from '~~/test/fixtures/shippingPolicy'

const attica = makeRegion()
const thessaloniki = makeRegion({ alpha: 'GR-B', sortOrder: 2, translations: { el: { name: 'Θεσσαλονίκη' }, en: { name: 'Thessaloniki' } } })
const home = (overrides: Partial<ShippingPolicyRow> = {}) => makeShippingPolicyRow(overrides)
const pickup = (overrides: Partial<ShippingPolicyRow> = {}) => makeShippingPolicyRow({ kind: 'pickup_point', ...overrides })
const inRegions = (...regions: typeof attica[]) => ({ regionCodes: regions.map(region => region.alpha), regions })

const inGreek = (region: ShippingPolicyRow['regions'][number]) => region.translations.el?.name
const crete = makeRegion({ alpha: 'GR-M', sortOrder: 3, translations: { el: { name: 'Κρήτη' }, en: { name: 'Crete' } } })
const without = (...regions: typeof attica[]) => ({ excludedRegionCodes: regions.map(region => region.alpha), excludedRegions: regions })
const greece: CountryDelivery = {
  code: 'GR',
  home: true,
  homeRegions: [],
  excludedRegions: [],
  lighterRegions: [],
  pickup: false,
  homeMaxWeightGrams: null,
  pickupMaxWeightGrams: null,
  payWayKeys: ['CREDIT_CARD', 'PAY_ON_DELIVERY'],
}

describe('deliveryByCountry', () => {
  it.each<[string, ShippingPolicyRow[], CountryDelivery[]]>([
    ['a store that ships nowhere', [], []],
    ['home delivery to the whole country', [home()], [greece]],
    ['home delivery and pickup points', [home(), pickup()], [{ ...greece, pickup: true }]],
    ['pickup points only', [pickup()], [{ ...greece, home: false, pickup: true }]],
    [
      'home delivery in some regions only, each named once',
      [home(inRegions(attica)), home({ providerCode: 'other', ...inRegions(attica, thessaloniki) })],
      [{ ...greece, homeRegions: ['Αττική', 'Θεσσαλονίκη'] }],
    ],
    [
      'some regions at home, pickup points elsewhere',
      [home(inRegions(attica)), pickup()],
      [{ ...greece, homeRegions: ['Αττική'], pickup: true }],
    ],
    [
      'one carrier with regions beside one that covers the country',
      [home(inRegions(attica)), home({ providerCode: 'other' })],
      [greece],
    ],
    [
      'a region the list of regions did not name, by its code',
      [home({ regionCodes: ['GR-X'], regions: [] })],
      [{ ...greece, homeRegions: ['GR-X'] }],
    ],
    [
      'region zones that add up to the whole country',
      [home({ ...inRegions(attica), homeReachesEveryRegion: true }), pickup()],
      [{ ...greece, pickup: true }],
    ],
    [
      'the heaviest each kind takes, when every carrier of the kind caps it',
      [home({ maxWeightGrams: 2000 }), home({ providerCode: 'other', maxWeightGrams: 3000 }), pickup({ maxWeightGrams: 20000 })],
      [{ ...greece, pickup: true, homeMaxWeightGrams: 3000, pickupMaxWeightGrams: 20000 }],
    ],
    [
      'no limit for a kind one of whose carriers has none',
      [home({ maxWeightGrams: 2000 }), pickup(), pickup({ providerCode: 'other', maxWeightGrams: 4000 })],
      [{ ...greece, pickup: true, homeMaxWeightGrams: 2000 }],
    ],
    [
      'a region no carrier reaches',
      [home(without(crete))],
      [{ ...greece, excludedRegions: ['Κρήτη'] }],
    ],
    [
      'only the region every country-wide carrier leaves out',
      [home(without(crete, attica)), home({ providerCode: 'other', ...without(crete) })],
      [{ ...greece, excludedRegions: ['Κρήτη'] }],
    ],
    [
      'a region left out country-wide that a region zone\'s carrier reaches',
      [home(without(crete)), home({ providerCode: 'other', ...inRegions(crete) })],
      [greece],
    ],
    [
      'a region that carries less than the rest, instead of the carrier\'s country row',
      [home({ maxWeightGrams: 20000 }), home({ maxWeightGrams: 2000, ...inRegions(crete) })],
      [{ ...greece, homeMaxWeightGrams: 20000, lighterRegions: [{ regions: ['Κρήτη'], maxWeightGrams: 2000 }] }],
    ],
    [
      'a region left to the lighter of two carriers',
      [home({ maxWeightGrams: 20000, ...without(crete) }), home({ providerCode: 'other', maxWeightGrams: 5000 })],
      [{ ...greece, homeMaxWeightGrams: 20000, lighterRegions: [{ regions: ['Κρήτη'], maxWeightGrams: 5000 }] }],
    ],
    [
      'no lighter region where another carrier there takes as much as elsewhere',
      [home({ maxWeightGrams: 20000 }), home({ maxWeightGrams: 2000, ...inRegions(crete) }), home({ providerCode: 'other', maxWeightGrams: 20000 })],
      [{ ...greece, homeMaxWeightGrams: 20000 }],
    ],
    [
      'every way to pay any delivery to the country takes, once',
      [home({ payWayKeys: ['PAY_ON_DELIVERY'] }), pickup({ payWayKeys: ['CREDIT_CARD', 'PAY_ON_DELIVERY'] })],
      [{ ...greece, pickup: true, payWayKeys: ['PAY_ON_DELIVERY', 'CREDIT_CARD'] }],
    ],
    [
      'two countries, each judged on its own rows, in the policy\'s order',
      [home(), pickup({ countryCode: 'CY', maxWeightGrams: 4000 })],
      [greece, { ...greece, code: 'CY', home: false, pickup: true, pickupMaxWeightGrams: 4000 }],
    ],
  ])('reads %s', (_case, rows, expected) => {
    expect(deliveryByCountry(rows, inGreek)).toEqual(expected)
  })

  it('names the regions as the page asks', () => {
    const inEnglish = (region: ShippingPolicyRow['regions'][number]) => region.translations.en?.name
    expect(deliveryByCountry([home(inRegions(thessaloniki))], inEnglish)[0]!.homeRegions).toEqual(['Thessaloniki'])
  })
})
