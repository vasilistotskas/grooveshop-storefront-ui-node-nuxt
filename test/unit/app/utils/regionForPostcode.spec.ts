import { describe, expect, it } from 'vitest'
import { regionForPostcode } from '~/utils/regionForPostcode'
import { makeRegion } from '~~/test/fixtures/shippingPolicy'

const first = makeRegion({ postcodePrefixes: ['15', '151', '17'] })
const second = makeRegion({ alpha: 'GR-B', sortOrder: 2, postcodePrefixes: ['17', '54'] })

describe('regionForPostcode', () => {
  it('prefers Mount Athos’s exact entry to Central Macedonia’s broader prefix', () => {
    const athos = makeRegion({ alpha: 'GR-69', sortOrder: 14, postcodePrefixes: ['63086', '63087'] })
    const macedonia = makeRegion({ alpha: 'GR-B', sortOrder: 2, postcodePrefixes: ['63'] })
    expect(regionForPostcode('630 86', [macedonia, athos])).toBe(athos)
    expect(regionForPostcode('63087', [athos, macedonia])).toBe(athos)
    expect(regionForPostcode('63088', [athos, macedonia])).toBe(macedonia)
  })

  it.each([
    ['15124', first],
    ['54 123', second],
    ['1 51 24', first],
    ['17123', undefined],
    ['99999', undefined],
    ['', undefined],
  ] as const)('matches a single region for "%s"', (postcode, expected) => {
    expect(regionForPostcode(postcode, [first, second])).toBe(expected)
  })
})
