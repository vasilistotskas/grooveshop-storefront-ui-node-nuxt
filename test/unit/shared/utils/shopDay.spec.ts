import { afterEach, describe, expect, it, vi } from 'vitest'
import { lastMoment, shopDay, shopYear } from '~~/shared/utils/shopDay'

describe('shopDay', () => {
  it.each([
    ['half past midnight in the shop in winter', '2026-12-01T22:30:00Z', '2026-12-02'],
    ['a minute before midnight in winter', '2026-12-01T21:59:00Z', '2026-12-01'],
    ['half past midnight in summer time', '2026-07-01T21:30:00Z', '2026-07-02'],
    ['a plain day, which is UTC midnight', '2026-12-01', '2026-12-01'],
  ])('is the calendar day in the shop: %s', (_when, time, day) => {
    expect(shopDay(time)).toBe(day)
    expect(shopDay(new Date(time))).toBe(day)
    expect(shopDay(Date.parse(time))).toBe(day)
  })
})

describe('lastMoment', () => {
  it.each([
    ['midnight', '2026-12-01T22:00:00Z', '2026-12-01'],
    ['a minute past midnight', '2026-12-01T22:01:00Z', '2026-12-02'],
    ['noon', '2026-12-02T10:00:00Z', '2026-12-02'],
  ])('is on the last day of what ends at %s', (_when, end, day) => {
    expect(shopDay(lastMoment(end))).toBe(day)
  })
})

describe('shopYear', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('turns with the shop\'s new year, two hours before UTC\'s', () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-31T21:59:00Z') })
    expect(shopYear()).toBe('2026')
    vi.setSystemTime(Date.parse('2026-12-31T22:00:00Z'))
    expect(shopYear()).toBe('2027')
  })
})
