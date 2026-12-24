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
const greece: CountryDelivery = { code: 'GR', home: true, homeRegions: [], pickup: false, homeMaxWeightGrams: null, pickupMaxWeightGrams: null }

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
      'two countries, each judged on its own rows, in the policy\'s order',
      [home(), pickup({ countryCode: 'CY', maxWeightGrams: 4000 })],
      [greece, { code: 'CY', home: false, homeRegions: [], pickup: true, homeMaxWeightGrams: null, pickupMaxWeightGrams: 4000 }],
    ],
  ])('reads %s', (_case, rows, expected) => {
    expect(deliveryByCountry(rows, inGreek)).toEqual(expected)
  })

  it('names the regions as the page asks', () => {
    const inEnglish = (region: ShippingPolicyRow['regions'][number]) => region.translations.en?.name
    expect(deliveryByCountry([home(inRegions(thessaloniki))], inEnglish)[0]!.homeRegions).toEqual(['Thessaloniki'])
  })
})
