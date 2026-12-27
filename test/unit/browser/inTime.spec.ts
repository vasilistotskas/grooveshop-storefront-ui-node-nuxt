import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { inTime } from '../../browser/inTime'

/** A page of a browser test that stands still is named, with what it was at. */
describe('inTime', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('names the page that did not end, the step it was at and the requests still open', async () => {
    const stands = inTime('/account', 15_000, async ({ at, open }) => {
      at('drawing')
      open.add('/api/cart')
      await new Promise(() => {})
    }).catch((error: Error) => error.message)
    await vi.advanceTimersByTimeAsync(15_000)

    await expect(stands).resolves.toBe('/account, drawing: not done after 15 seconds (open requests: /api/cart)')
  })

  it('gives back what was found, and names the page of any other error', async () => {
    await expect(inTime('/cart', 15_000, async () => 'found')).resolves.toBe('found')
    await expect(inTime('/cart', 15_000, async () => {
      throw new Error('no such element')
    })).rejects.toThrow('/cart, opening a tab: no such element (open requests: none)')
    expect(vi.getTimerCount()).toBe(0)
  })
})
