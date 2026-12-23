import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'

/**
 * A wait in whole seconds, read off the clock: what a page that slept through
 * part of it (a locked phone runs no timer) still has to wait is what is left
 * until the moment the wait ends, never the seconds it did not count. A clock
 * set back moves that moment away, and must not make the wait longer.
 */
describe('useWaitCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  const countdown = (...args: Parameters<typeof useWaitCountdown>) => effectScope().run(() => useWaitCountdown(...args))!

  it('counts down in whole seconds and ends once', async () => {
    const onComplete = vi.fn()
    const { remaining, start } = countdown(0, { onComplete })

    start(3)
    expect(remaining.value).toBe(3)
    await vi.advanceTimersByTimeAsync(2_999)
    expect(remaining.value).toBe(1)
    expect(onComplete).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    expect(remaining.value).toBe(0)
    await vi.advanceTimersByTimeAsync(5_000)
    expect(onComplete).toHaveBeenCalledOnce()
  })

  it('counts the time a suspended page slept', async () => {
    const { remaining, start } = countdown()
    start(60)
    await vi.advanceTimersByTimeAsync(2_000)

    // The clock moved on and no timer ran.
    vi.setSystemTime(Date.now() + 30_000)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(remaining.value).toBe(27)

    vi.setSystemTime(Date.now() + 3_600_000)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(remaining.value).toBe(0)
  })

  it('never waits longer because the clock was set back', async () => {
    const onComplete = vi.fn()
    const { remaining, start } = countdown(0, { onComplete })
    start(5)
    await vi.advanceTimersByTimeAsync(2_000)
    expect(remaining.value).toBe(3)

    vi.setSystemTime(Date.now() - 3_600_000)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(remaining.value).toBe(2)
    expect(onComplete).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(2_000)
    expect(remaining.value).toBe(0)
    expect(onComplete).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('starts over with a new wait', async () => {
    const { remaining, start } = countdown()
    start(10)
    await vi.advanceTimersByTimeAsync(4_000)

    start(7)

    expect(remaining.value).toBe(7)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(remaining.value).toBe(6)
  })

  it('shows the wait it is given before it starts, and runs no timer for it', async () => {
    const { remaining } = countdown(30)

    await vi.advanceTimersByTimeAsync(5_000)

    expect(remaining.value).toBe(30)
    expect(vi.getTimerCount()).toBe(0)
  })
})
