import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { loadAgainOnce } from '~/utils/loadAgain'
import { refuseSessionStorage } from '~~/test/helpers/sessionStorage'

const { reload } = vi.hoisted(() => ({ reload: vi.fn() }))
mockNuxtImport('reloadNuxtApp', () => reload)

describe('loadAgainOnce', () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.useFakeTimers({ toFake: ['Date'] })
    window.history.replaceState(null, '', '/blog?page=2')
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('loads a page once until the time is over, whatever its query, and another one all the same', () => {
    expect([loadAgainOnce(1000), loadAgainOnce(1000)]).toEqual([true, false])
    window.history.replaceState(null, '', '/blog')
    expect(loadAgainOnce(1000)).toBe(false)
    vi.setSystemTime(Date.now() + 1001)
    expect(loadAgainOnce(1000)).toBe(true)
    window.history.replaceState(null, '', '/products')
    expect(loadAgainOnce(1000)).toBe(true)

    expect(reload.mock.calls).toEqual([[{ force: true }], [{ force: true }], [{ force: true }]])
  })

  it('never loads one it cannot note', () => {
    refuseSessionStorage()

    expect([loadAgainOnce(1000), reload.mock.calls]).toEqual([false, []])
  })
})
