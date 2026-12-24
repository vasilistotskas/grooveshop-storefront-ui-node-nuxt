type PolicyRegion = ShippingPolicyRow['regions'][number]

/** Where one country's orders can go, as the store's shipping policy lists it. */
export interface CountryDelivery {
  /** ISO 3166-1 alpha-2. */
  code: string
  /** Whether any carrier delivers to the shopper's address. */
  home: boolean
  /**
   * The regions home delivery is limited to, where no carrier covers the whole
   * country; empty otherwise. Regions are as `regionName` names them.
   */
  homeRegions: string[]
  /** The regions of a country-wide home delivery that no carrier reaches. */
  excludedRegions: string[]
  /** Regions where home delivery takes less than elsewhere, one entry per limit. */
  lighterRegions: Array<{ regions: string[], maxWeightGrams: number }>
  /** Whether any carrier delivers to a pickup point. */
  pickup: boolean
  /**
   * The heaviest parcel any carrier takes to an address, and to a pickup
   * point; `null` where there is none of the kind, or one of its carriers
   * states no limit.
   */
  homeMaxWeightGrams: number | null
  pickupMaxWeightGrams: number | null
  /** The `key`s of the ways to pay some delivery to the country can use. */
  payWayKeys: string[]
}

/** The heaviest of the rows' caps, when every one of them has a cap. */
function heaviest(rows: readonly ShippingPolicyRow[]): number | null {
  return rows.length > 0 && rows.every(row => row.maxWeightGrams !== null)
    ? Math.max(...rows.map(row => row.maxWeightGrams!))
    : null
}

/**
 * The home-delivery rows that serve one region: each carrier's row for the
 * region, which applies there instead of its country-wide one, else its
 * country-wide row where that reaches the region.
 */
function servingRows(homeRows: readonly ShippingPolicyRow[], region: string): ShippingPolicyRow[] {
  return [...new Set(homeRows.map(row => row.providerCode))].flatMap((provider) => {
    const carrier = homeRows.filter(row => row.providerCode === provider)
    return carrier.find(row => row.regionCodes.includes(region))
      ?? carrier.find(row => row.regionCodes.length === 0 && !row.excludedRegionCodes.includes(region))
      ?? []
  })
}

/**
 * The delivery limits a shopper is told before an order (Directive
 * 2011/83/EU art. 8(3)), read from `GET /api/shipping/policy`: one entry per
 * country, in the policy's order.
 *
 * Django's rows say what there is: a country with no home-delivery row is
 * served at pickup points only; a home row without `regionCodes` covers the
 * country but its `excludedRegionCodes`; a row with `regionCodes` covers
 * those regions. Where no carrier has a country-wide home row, home delivery
 * reaches the named regions only, unless they are all of them.
 */
export function deliveryByCountry(
  rows: readonly ShippingPolicyRow[],
  regionName: (region: PolicyRegion) => string | undefined,
): CountryDelivery[] {
  return [...new Set(rows.map(row => row.countryCode))].map((code) => {
    const country = rows.filter(row => row.countryCode === code)
    const homeRows = country.filter(row => row.kind === 'home_delivery')
    const pickupRows = country.filter(row => row.kind === 'pickup_point')
    const countryWide = homeRows.filter(row => row.regionCodes.length === 0)
    const regional = homeRows.filter(row => row.regionCodes.length > 0)

    const records = new Map(homeRows
      .flatMap(row => [...row.regions, ...row.excludedRegions])
      .map(region => [region.alpha, region]))
    const names = (codes: readonly string[]) => codes.map((alpha) => {
      const region = records.get(alpha)
      return (region && regionName(region)) ?? alpha
    })

    const inRegionRows = new Set(regional.flatMap(row => row.regionCodes))
    const excluded = [...new Set(countryWide.flatMap(row => row.excludedRegionCodes))]
    const unreached = excluded.filter(alpha => servingRows(homeRows, alpha).length === 0)

    const homeMaxWeightGrams = heaviest(countryWide.length ? countryWide : regional)
    const lighter = new Map<number, string[]>()
    for (const alpha of new Set([...inRegionRows, ...excluded])) {
      const cap = heaviest(servingRows(homeRows, alpha))
      if (cap !== null && (homeMaxWeightGrams === null || cap < homeMaxWeightGrams)) {
        lighter.set(cap, [...(lighter.get(cap) ?? []), alpha])
      }
    }

    const limitedToRegions = homeRows.length > 0 && countryWide.length === 0
      && !homeRows.some(row => row.homeReachesEveryRegion)

    return {
      code,
      home: homeRows.length > 0,
      homeRegions: limitedToRegions ? names([...inRegionRows]) : [],
      excludedRegions: names(unreached),
      lighterRegions: [...lighter].map(([maxWeightGrams, codes]) => ({ regions: names(codes), maxWeightGrams })),
      pickup: pickupRows.length > 0,
      homeMaxWeightGrams,
      pickupMaxWeightGrams: heaviest(pickupRows),
      payWayKeys: [...new Set(country.flatMap(row => row.payWayKeys))],
    }
  })
}
