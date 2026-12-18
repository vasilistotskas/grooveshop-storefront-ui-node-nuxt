/** Keep an automatic choice editable. A manual or saved value owns the field
 * until cleared, even if it later returns to the last automatic value. A
 * postcode that names no single region takes an automatic choice back to
 * what the field held before it (storefront#666: a shared prefix fills
 * nothing). */
export function useRegionFromPostcode(
  state: { zipcode?: string, country?: string, region?: string },
  country: () => Country | undefined,
  regions: () => Region[] | undefined,
) {
  let automatic: string | undefined
  // What the field held before the first automatic choice.
  let replaced: string | undefined
  watch(() => state.region, () => {
    automatic = undefined
  }, { flush: 'sync' })

  // A postcode can arrive before the list, while the previous country's
  // regions are still on screen. Only follow changes after entry starts.
  let edited = false
  watch(() => state.zipcode, () => {
    edited = true
  }, { flush: 'sync' })
  watch([() => state.zipcode, regions], ([postcode, rows]) => {
    if (!edited || !postcode || !rows) return
    if (!postcodeMatches(country(), postcode)) return
    if (state.region && state.region !== defaultSelectOptionChoose && state.region !== automatic) return

    const owned = automatic !== undefined && state.region === automatic
    const match = regionForPostcode(postcode, rows.filter(row => row.country === state.country))
    if (match) {
      if (!owned) replaced = state.region
      state.region = match.alpha
      automatic = match.alpha
    }
    else if (owned) {
      state.region = replaced
    }
  })

  // Restoring an address is not a postcode edit, even if its region is blank.
  return () => {
    edited = false
    automatic = undefined
  }
}
