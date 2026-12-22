import { describe, expect, it } from 'vitest'
import { retryAfterSeconds } from '~/utils/retryAfter'

const NOW = Date.parse('Tue, 22 Dec 2026 18:00:00 GMT')

describe('retryAfterSeconds', () => {
  it.each([
    ['a number of seconds', '10', 10],
    ['an HTTP date', 'Tue, 22 Dec 2026 18:00:30 GMT', 30],
    ['no header', null, 5],
    ['an empty header', '', 5],
    ['zero', '0', 5],
    ['a date gone by', 'Tue, 22 Dec 2026 17:59:00 GMT', 5],
    ['text that is neither', 'soon 2027', 5],
    ['a date that is none', 'Tue, 99 Dec 2026 18:00:00 GMT', 5],
    ['more seconds than a page holds anyone', '86400', 120],
    ['a date far ahead', 'Wed, 23 Dec 2026 18:00:00 GMT', 120],
  ])('reads %s', (_what, header, seconds) => {
    expect(retryAfterSeconds(header, NOW)).toBe(seconds)
  })
})
