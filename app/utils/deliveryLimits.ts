/** Where one country's orders can go, as the store's shipping policy lists it. */
export interface CountryDelivery {
  /** ISO 3166-1 alpha-2. */
  code: string
  /** Whether any carrier delivers to the shopper's address. */
  home: boolean
  /**
   * The regions home delivery is limited to, as `regionName` names them;
   * empty when it reaches the whole country (or there is none).
   */
  homeRegions: string[]
  /** Whether any carrier delivers to a pickup point. */
  pickup: boolean
  /**
   * The heaviest parcel any carrier takes to an address, and to a pickup
   * point; `null` where there is none of the kind, or one of its carriers
   * states no limit.
   */
  homeMaxWeightGrams: number | null
  pickupMaxWeightGrams: number | null
}

/** The heaviest of the rows' caps, when every one of them has a cap. */
function heaviest(rows: readonly ShippingPolicyRow[]): number | null {
  return rows.length > 0 && rows.every(row => row.maxWeightGrams !== null)
    ? Math.max(...rows.map(row => row.maxWeightGrams!))
    : null
}

/**
 * The delivery limits a shopper is told before an order (Directive
 * 2011/83/EU art. 8(3)), read from `GET /api/shipping/policy`: one entry per
 * country, in the policy's order.
 *
 * Django's rows say what there is, never what there is not, so a country with
 * no home-delivery row is served at pickup points only, and one whose every
 * home-delivery row names regions is served at home in those regions only,
 * unless they are all of them.
 */
export function deliveryByCountry(
  rows: readonly ShippingPolicyRow[],
  regionName: (region: ShippingPolicyRow['regions'][number]) => string | undefined,
): CountryDelivery[] {
  return [...new Set(rows.map(row => row.countryCode))].map((code) => {
    const country = rows.filter(row => row.countryCode === code)
    const homeRows = country.filter(row => row.kind === 'home_delivery')
    const pickupRows = country.filter(row => row.kind === 'pickup_point')
    const regional = homeRows.length > 0
      && homeRows.every(row => row.regionCodes.length > 0 && !row.homeReachesEveryRegion)
    const homeRegions = regional
      ? [...new Set(homeRows.flatMap(row => row.regionCodes.map((alpha) => {
          const region = row.regions.find(entry => entry.alpha === alpha)
          return (region && regionName(region)) ?? alpha
        })))]
      : []
    return {
      code,
      home: homeRows.length > 0,
      homeRegions,
      pickup: pickupRows.length > 0,
      homeMaxWeightGrams: heaviest(homeRows),
      pickupMaxWeightGrams: heaviest(pickupRows),
    }
  })
}
