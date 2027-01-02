import { afterEach, describe, expect, it, vi } from 'vitest'

describe('useShopYear', () => {
  afterEach(() => {
    vi.useRealTimers()
    clearNuxtState('shop-year')
  })

  it('stays the year the server wrote, whatever the browser takes the date for', () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-31T21:59:00Z') })
    expect(useShopYear().value).toBe('2026')
    vi.setSystemTime(Date.parse('2027-01-01T10:00:00Z'))
    expect(useShopYear().value).toBe('2026')
  })
})
