import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'

/** Whether the shopper is signed in is said once it is known, and at once when it is. */
const { loggedIn, ready, preview } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { loggedIn: ref(false), ready: ref(false), preview: { value: null as string | null } }
})
mockNuxtImport('useUserSession', () => () => ({
  loggedIn,
  user: ref(null),
  session: ref({}),
  ready,
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))
mockNuxtImport<typeof usePrivatePreview>('usePrivatePreview', () => () => preview.value as ReturnType<typeof usePrivatePreview>)

beforeEach(() => {
  loggedIn.value = false
  ready.value = false
  preview.value = null
})

describe('useSignedIn', () => {
  it.each([true, false])('says nothing before the session is known, then what it says: %s', async (member) => {
    const said = vi.fn()
    void useSignedIn()().then(said)
    await flushPromises()
    expect(said).not.toHaveBeenCalled()

    loggedIn.value = member
    ready.value = true
    await flushPromises()
    expect(said.mock.calls).toEqual([[member]])
  })

  it.each([true, false])('answers at once when it is known: %s', async (member) => {
    ready.value = true
    loggedIn.value = member
    await expect(useSignedIn()()).resolves.toBe(member)
  })

  it('answers for the sample visitor of a private page\'s preview, whose session nobody reads', async () => {
    preview.value = 'sign-in'
    await expect(useSignedIn()()).resolves.toBe(false)
    loggedIn.value = true
    await expect(useSignedIn()()).resolves.toBe(true)
  })
})
