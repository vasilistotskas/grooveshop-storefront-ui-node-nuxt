import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'

const NOW = Date.parse('2026-12-27T10:00:00Z')
const inSeconds = (seconds: number) => new Date(NOW + seconds * 1000).toISOString()

describe('useAnswerExpiry', () => {
  /** What the answer states now, and what a refetch brings. */
  let answer: Ref<(string | null)[]>
  let refetched: (string | null)[]
  /** Set, the refetch fails, and Nuxt puts the default in the answer's place. */
  const error = ref<Error>()
  let fails: number | false
  const refresh = vi.fn(async () => {
    error.value = fails ? Object.assign(new Error(String(fails)), { status: fails }) : undefined
    answer.value = fails ? [] : refetched
  })

  const open = async () => {
    let hasPassed!: (moment: string | null) => boolean
    const wrapper = await mountSuspended(defineComponent({
      setup() {
        hasPassed = useAnswerExpiry()(() => answer.value, { data: answer, error, refresh })
        return () => null
      },
    }), { route: false })
    return { wrapper, passed: () => answer.value.map(hasPassed) }
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], now: NOW })
    refresh.mockClear()
    answer = ref([])
    refetched = []
    fails = false
    error.value = undefined
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('says so at the moment itself, not before, and asks again', async () => {
    answer.value = [inSeconds(1), inSeconds(5), null]
    const { passed } = await open()
    refetched = answer.value

    await vi.advanceTimersByTimeAsync(999)
    expect(passed()).toEqual([false, false, false])
    expect(refresh).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    expect(passed()).toEqual([true, false, false])
    expect(refresh).toHaveBeenCalledOnce()
  })

  it('asks once more after a pause for an answer that came back as it was, and then no more', async () => {
    answer.value = [inSeconds(1)]
    refetched = answer.value
    const { passed } = await open()

    await vi.advanceTimersByTimeAsync(10_999)
    expect(refresh).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(refresh).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(600_000)
    expect(refresh).toHaveBeenCalledTimes(2)
    expect(passed()).toEqual([true])
  })

  it('has nothing more to ask once a new answer holds, until that one passes', async () => {
    answer.value = [inSeconds(1)]
    refetched = [inSeconds(60)]
    const { passed } = await open()

    await vi.advanceTimersByTimeAsync(59_999)
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(passed()).toEqual([false])

    await vi.advanceTimersByTimeAsync(1)
    expect(refresh).toHaveBeenCalledTimes(2)
    expect(passed()).toEqual([true])
  })

  it('sees the next moment pass while the answer to the first is still the old one', async () => {
    answer.value = [inSeconds(1), inSeconds(5)]
    refetched = answer.value
    const { passed } = await open()

    await vi.advanceTimersByTimeAsync(5_000)

    expect(passed()).toEqual([true, true])
    expect(refresh).toHaveBeenCalledTimes(2)
  })

  // While a page hydrates, Nuxt answers a refresh from the page's own payload (`useAsyncData`).
  it('hides at once what a kept page said, and asks only once that page has hydrated', async () => {
    const nuxtApp = useNuxtApp()
    nuxtApp.isHydrating = true
    try {
      answer.value = [inSeconds(-1)]
      refetched = [inSeconds(60)]
      const { passed } = await open()
      await nextTick()
      expect(passed()).toEqual([true])
      expect(refresh).not.toHaveBeenCalled()

      nuxtApp.isHydrating = false
      await nuxtApp.callHook('app:suspense:resolve')
      await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce())
      expect(passed()).toEqual([false])
    }
    finally {
      nuxtApp.isHydrating = false
    }
  })

  it('does not ask for a page left before it hydrated', async () => {
    const nuxtApp = useNuxtApp()
    nuxtApp.isHydrating = true
    try {
      answer.value = [inSeconds(-1)]
      const { wrapper } = await open()
      await nextTick()

      wrapper.unmount()
      nuxtApp.isHydrating = false
      await nuxtApp.callHook('app:suspense:resolve')
      const ready = Promise.withResolvers<true>()
      onNuxtReady(() => ready.resolve(true))
      await vi.advanceTimersByTimeAsync(1_000)
      await ready.promise

      expect(refresh).not.toHaveBeenCalled()
    }
    finally {
      nuxtApp.isHydrating = false
    }
  })

  // The clock goes on while a device sleeps; its timers do not.
  it.each([
    ['the tab is shown again', () => {
      const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
      document.dispatchEvent(new Event('visibilitychange'))
      return () => {
        visibility.mockReturnValue('visible')
        document.dispatchEvent(new Event('visibilitychange'))
      }
    }],
    ['the browser brings the page back', () => () => window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))],
  ])('judges again when %s, whatever its timer had left', async (_how, away) => {
    answer.value = [inSeconds(60), inSeconds(7200)]
    refetched = [inSeconds(7200)]
    const { passed } = await open()
    const back = away()
    await nextTick()

    vi.setSystemTime(NOW + 3_600_000)
    expect(passed()).toEqual([false, false])
    back()
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce())

    expect(passed()).toEqual([false])
  })

  it('keeps what still holds when the new answer does not come, and asks once more', async () => {
    answer.value = [inSeconds(1), null]
    refetched = [null]
    const { passed } = await open()
    fails = 503

    await vi.advanceTimersByTimeAsync(1_000)
    expect(answer.value).toEqual([inSeconds(1), null])
    expect(passed()).toEqual([true, false])

    fails = false
    await vi.advanceTimersByTimeAsync(10_000)
    expect(refresh).toHaveBeenCalledTimes(2)
    expect(answer.value).toEqual([null])
  })

  it('shows nothing more of what Django refuses, and does not ask again', async () => {
    answer.value = [inSeconds(1), null]
    await open()
    fails = 404

    await vi.advanceTimersByTimeAsync(600_000)

    expect(answer.value).toEqual([])
    expect(refresh).toHaveBeenCalledOnce()
  })

  it('lets go of a moment the answer no longer states', async () => {
    answer.value = [inSeconds(1)]
    await open()

    answer.value = [inSeconds(60)]
    await nextTick()
    await vi.advanceTimersByTimeAsync(30_000)

    expect(refresh).not.toHaveBeenCalled()
  })

  it('leaves no timer behind when its page goes', async () => {
    answer.value = [inSeconds(1)]
    const { wrapper } = await open()

    wrapper.unmount()
    await vi.advanceTimersByTimeAsync(30_000)

    expect(refresh).not.toHaveBeenCalled()
  })

  it('does not ask again for a page left while the first answer is on its way', async () => {
    answer.value = [inSeconds(1)]
    refetched = answer.value
    const { wrapper } = await open()
    let arrives!: () => void
    refresh.mockImplementationOnce(() => new Promise<void>((resolve) => {
      arrives = resolve
    }))
    await vi.advanceTimersByTimeAsync(1_000)

    wrapper.unmount()
    arrives()
    await vi.advanceTimersByTimeAsync(30_000)

    expect(refresh).toHaveBeenCalledOnce()
  })

  it('does not ask again for a page left in the pause', async () => {
    answer.value = [inSeconds(1)]
    refetched = answer.value
    const { wrapper } = await open()
    await vi.advanceTimersByTimeAsync(1_000)

    wrapper.unmount()
    await vi.advanceTimersByTimeAsync(30_000)

    expect(refresh).toHaveBeenCalledOnce()
  })
})
