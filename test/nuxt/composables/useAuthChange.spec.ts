import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { user, onResponse, onResponseError } = await vi.hoisted(async () => ({
  user: (await import('vue')).ref<{ id: number } | null>(null),
  onResponse: vi.fn((..._args: unknown[]) => Promise.resolve()),
  onResponseError: vi.fn((..._args: unknown[]) => Promise.resolve()),
}))
mockNuxtImport('useUserSession', () => () => ({ user, loggedIn: ref(false), ready: ref(true), error: ref(null), fetch: vi.fn(), clear: vi.fn() }))
mockNuxtImport('onAllAuthResponse', () => onResponse)
mockNuxtImport('onAllAuthResponseError', () => onResponseError)

const ANNA = { id: 7 }
const BASIL = { id: 8 }
const GONE = { status: 410 }
type Hooks = ReturnType<ReturnType<typeof useAuthChange>>

const answer = async (hooks: Hooks) => {
  await hooks.onResponse({ response: GONE } as Parameters<Hooks['onResponse']>[0])
  await hooks.onResponseError({ response: GONE } as Parameters<Hooks['onResponseError']>[0])
}
/** Who has the tab now, as the auth plugin's watcher tells it. */
const becomes = (shopper: { id: number } | null) => {
  user.value = shopper
  useState<number>(SHOPPER_TURN_STATE).value++
}

describe('useAuthChange', () => {
  beforeEach(() => {
    user.value = ANNA
    onResponse.mockClear()
    onResponseError.mockClear()
  })

  it('hands the answer on, with what the request says of itself', async () => {
    await answer(useAuthChange()({ explicit: true }))

    expect(onResponse.mock.calls).toEqual([[GONE, { explicit: true }]])
    expect(onResponseError.mock.calls).toEqual([[GONE, { explicit: true }]])
  })

  // An expired session (410) clears the session the browser has now.
  it.each([
    ['a sign-out', [null]],
    ['another account', [null, BASIL]],
    ['the same account signed in again', [null, ANNA]],
  ])('says nothing of an answer that comes after %s', async (_what, shoppers) => {
    const hooks = useAuthChange()()
    shoppers.forEach(becomes)

    await answer(hooks)

    expect(onResponse).not.toHaveBeenCalled()
    expect(onResponseError).not.toHaveBeenCalled()
  })
})
