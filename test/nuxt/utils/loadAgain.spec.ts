import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { loadAgainOnce } from '~/utils/loadAgain'

const { reload } = vi.hoisted(() => ({ reload: vi.fn() }))
mockNuxtImport('reloadNuxtApp', () => reload)

describe('loadAgainOnce', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    window.history.replaceState(null, '', '/blog?page=2')
  })
  afterEach(() => {
    vi.useRealTimers()
    sessionStorage.clear()
  })

  it('loads a page once until the time is over, whatever its query, and another one all the same', () => {
    expect([loadAgainOnce(1000), loadAgainOnce(1000)]).toEqual([true, false])
    window.history.replaceState(null, '', '/blog')
    expect(loadAgainOnce(1000)).toBe(false)
    vi.setSystemTime(Date.now() + 1001)
    expect(loadAgainOnce(1000)).toBe(true)
    expect(loadAgainOnce(1000, '/products')).toBe(true)

    expect(reload.mock.calls).toEqual([[{ path: undefined, force: true }], [{ path: undefined, force: true }], [{ path: '/products', force: true }]])
  })

  it('never loads one it cannot note', () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('refused', 'SecurityError')
      },
    })

    expect([loadAgainOnce(1000), reload.mock.calls]).toEqual([false, []])
    vi.unstubAllGlobals()
  })
})
