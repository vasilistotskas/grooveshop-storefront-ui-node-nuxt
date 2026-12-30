import { describe, expect, it } from 'vitest'
import { isLetterKey, withGreekKeys } from '~/utils/greekKeys'

describe('the key of a Latin letter', () => {
  it.each([
    ['z', 'z', true], ['Z', 'z', true], ['ζ', 'z', true], ['Ζ', 'z', true],
    ['κ', 'k', true], ['υ', 'y', true], ['ω', 'v', true], ['ς', 'w', true], ['χ', 'x', true], ['σ', 's', true], ['α', 'a', true],
    ['y', 'z', false], ['υ', 'z', false], ['Enter', 'e', false],
  ])('typing %s is that of %s: %s', (key, letter, own) => {
    expect(isLetterKey({ key }, letter)).toBe(own)
  })
})

describe('shortcuts on a Greek keyboard', () => {
  it('are declared under the Greek letter of the same key too, and only those on a letter', () => {
    expect(withGreekKeys({ meta_z: 1, meta_shift_z: 2, meta_k: 3, alt_arrowup: 4, escape: 5, k: 6 })).toEqual({
      meta_z: 1, meta_ζ: 1, meta_shift_z: 2, meta_shift_ζ: 2, meta_k: 3, meta_κ: 3, alt_arrowup: 4, escape: 5, k: 6, κ: 6,
    })
  })
})
