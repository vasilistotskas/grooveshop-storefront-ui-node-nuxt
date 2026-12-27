import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import type { RouteLocationNormalized } from 'vue-router'
import guest from '~/middleware/guest'

/**
 * The guard on the sign-in pages (login, signup, password reset, MFA
 * challenge): a shopper who is already signed in goes to the page of the
 * account that asked for the sign-in, else to their account; a guest passes.
 */
const { loggedIn, ready, navigateToMock } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { loggedIn: ref(false), ready: ref(true), navigateToMock: vi.fn() }
})

mockNuxtImport('useUserSession', () => () => ({
  loggedIn,
  user: ref(null),
  session: ref({}),
  ready,
  fetch: vi.fn(() => Promise.resolve()),
  clear: vi.fn(() => Promise.resolve()),
}))
mockNuxtImport('navigateTo', () => navigateToMock)

const at = (path: string) => useRouter().resolve(path) as unknown as RouteLocationNormalized
const run = (path: string) => guest(at(path), at('/'))
/** Where the guard sent the shopper. */
const sentTo = () => navigateToMock.mock.calls.map(([target]) => useRouter().resolve(target).fullPath)

describe('guest middleware', () => {
  beforeEach(() => {
    loggedIn.value = false
    ready.value = true
  })

  it.each([
    ['/account/login', '/account'],
    ['/account/signup', '/account'],
    // A page of the account asked for the sign-in.
    ['/account/login?next=/account/orders?page=2', '/account/orders?page=2'],
    ['/account/login?next=/en/account/orders', '/en/account/orders'],
    // Any other is the page whose sign-in link they pressed.
    ['/account/login?next=/blog', '/account'],
    ['/account/login?next=/', '/account'],
    // No way back to a form, off the store or nowhere.
    ['/account/login?next=/account/signup', '/account'],
    ['/account/login?next=//evil.example/account', '/account'],
    ['/account/login?next=/no-such-page/at-all', '/account'],
  ])('sends a signed-in shopper from %s to %s', async (path, target) => {
    loggedIn.value = true

    await run(path)

    expect(sentTo()).toEqual([target])
  })

  it('waits for the session of a page the cache kept before it lets anyone in', async () => {
    ready.value = false
    const passed = run('/account/login?next=/blog')
    await flushPromises()
    expect(navigateToMock).not.toHaveBeenCalled()

    loggedIn.value = true
    ready.value = true
    await passed
    expect(sentTo()).toEqual(['/account'])
  })

  it('lets a guest through', async () => {
    await expect(run('/account/login')).resolves.toBeUndefined()
    expect(navigateToMock).not.toHaveBeenCalled()
  })
})
