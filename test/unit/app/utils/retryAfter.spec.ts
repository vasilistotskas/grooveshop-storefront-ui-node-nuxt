import { describe, expect, it, vi } from 'vitest'
import { retryAfterSeconds } from '~/utils/retryAfter'

const NOW = Date.parse('Tue, 22 Dec 2026 18:00:00 GMT')

describe('retryAfterSeconds', () => {
  // The browser's own time zone is what `Date.parse` gives a date without one.
  it('reads an asctime date as GMT in a browser that is elsewhere, its one-digit day padded with a space', () => {
    vi.stubEnv('TZ', 'Pacific/Honolulu')
    expect(new Date(2026, 11, 1).getTimezoneOffset()).toBe(600)

    expect(retryAfterSeconds('Tue Dec  1 18:00:30 2026', Date.parse('Tue, 01 Dec 2026 18:00:00 GMT'))).toBe(30)
  })

  it.each([
    ['a number of seconds', '10', 10],
    ['an HTTP date', 'Tue, 22 Dec 2026 18:00:30 GMT', 30],
    ['an HTTP date in the RFC 850 form', 'Tuesday, 22-Dec-26 18:00:30 GMT', 30],
    ['an HTTP date in the asctime form, which is GMT without saying so', 'Tue Dec 22 18:00:30 2026', 30],
    ['an asctime date that is none', 'Tue Dec 99 18:00:30 2026', 5],
    ['a date in no HTTP form', '2026-12-22 18:00:30', 5],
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
