import { afterEach, describe, expect, it } from 'vitest'
import { formatDeliveryDate } from '~/utils/deliveryDate'

const ZONE = process.env.TZ

afterEach(() => {
  if (ZONE === undefined) delete process.env.TZ
  else process.env.TZ = ZONE
})

describe('formatDeliveryDate', () => {
  it.each([
    { date: '2026-12-17', locale: 'el', text: 'Πέμ 17/12' },
    { date: '2026-12-17', locale: 'en', text: 'Thu 17/12' },
    // Day and month are not padded, and a month boundary keeps its own day.
    { date: '2026-12-01', locale: 'en', text: 'Tue 1/12' },
    { date: '2027-01-01', locale: 'el', text: 'Παρ 1/1' },
  ])('prints $date as "$text" in $locale', ({ date, locale, text }) => {
    expect(formatDeliveryDate(date, locale)).toBe(text)
  })

  // The date is the store's own calendar day: the zone of the server or the
  // visitor must not move it.
  it.each(['America/Los_Angeles', 'Pacific/Auckland'])('prints the same day in the zone %s', (zone) => {
    process.env.TZ = zone

    expect(formatDeliveryDate('2026-12-17', 'en')).toBe('Thu 17/12')
  })
})
