import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'

const NOW = Date.parse('2026-12-27T10:00:00Z')

describe('useMomentPassed', () => {
  const moment = ref<number>()

  const mountWith = async () => {
    let passed!: Readonly<Ref<boolean>>
    const wrapper = await mountSuspended(defineComponent({
      setup() {
        passed = useMomentPassed()(() => moment.value)
        return () => null
      },
    }), { route: false })
    return { wrapper, passed }
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], now: NOW })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('turns at the moment itself, not before', async () => {
    moment.value = NOW + 1000
    const { passed } = await mountWith()

    await vi.advanceTimersByTimeAsync(999)
    expect(passed.value).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(passed.value).toBe(true)
  })

  it('has not passed while there is no moment', async () => {
    moment.value = undefined
    const { passed } = await mountWith()

    await vi.advanceTimersByTimeAsync(1000)
    expect(passed.value).toBe(false)
  })

  it('follows a moment that changes, and lets go of the one before', async () => {
    moment.value = NOW + 1000
    const { passed } = await mountWith()

    moment.value = undefined
    await nextTick()
    await vi.advanceTimersByTimeAsync(1000)
    expect(passed.value).toBe(false)

    moment.value = NOW + 2000
    await nextTick()
    await vi.advanceTimersByTimeAsync(1000)
    expect(passed.value).toBe(true)
  })

  it('leaves no timer behind when its page goes', async () => {
    moment.value = NOW + 1000
    const { wrapper, passed } = await mountWith()

    wrapper.unmount()
    await vi.advanceTimersByTimeAsync(1000)
    expect(passed.value).toBe(false)
  })
})
