/** Mirror Django's region.data.greece.region_for_postcode: an exact entry
 * beats a broader prefix, but a shared longest prefix names no region. */
export function regionForPostcode(postcode: string, regions: readonly Region[]): Region | undefined {
  const compact = postcode.replace(/\s/g, '')
  let longest = 0
  let match: Region | undefined
  for (const region of regions) {
    for (const prefix of region.postcodePrefixes) {
      if (!prefix || prefix.length < longest || !compact.startsWith(prefix)) continue
      if (prefix.length > longest) {
        longest = prefix.length
        match = region
      }
      else if (match?.alpha !== region.alpha) {
        match = undefined
      }
    }
  }
  return match
}
