import { describe, expect, it } from 'vitest'
import { formatCountdown } from '~/utils/countdown'

describe('formatCountdown', () => {
  it.each([[0, '0:00'], [7, '0:07'], [60, '1:00'], [125, '2:05']])('writes %i seconds as %s', (seconds, text) => {
    expect(formatCountdown(seconds)).toBe(text)
  })
})
