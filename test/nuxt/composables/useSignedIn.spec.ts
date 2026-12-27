import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import type { RouteLocationNormalized } from 'vue-router'

/** Whether the shopper is signed in is said once it is known, and at once when it is. */
const { loggedIn, ready, error, status, fetchSession, preview } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { loggedIn: ref(false), ready: ref(false), error: ref<Error | null>(null), status: ref('idle'), fetchSession: vi.fn(), preview: { value: null as string | null } }
})
mockNuxtImport('useUserSession', () => () => ({
  loggedIn,
  user: ref(null),
  session: ref({}),
  ready,
  error,
  status,
  fetch: fetchSession,
  clear: () => Promise.resolve(),
}))
mockNuxtImport<typeof usePrivatePreview>('usePrivatePreview', () => () => preview.value as ReturnType<typeof usePrivatePreview>)

beforeEach(() => {
  loggedIn.value = false
  ready.value = false
  error.value = null
  status.value = 'idle'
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

  describe('when the session could not be read', () => {
    /** Reads it as nuxt-auth-utils does, with this answer once it is let go. */
    const readsAs = (answer: 'member' | 'guest' | 'failure') => {
      const { promise, resolve } = Promise.withResolvers<true>()
      fetchSession.mockImplementation(async () => {
        status.value = 'pending'
        await promise
        loggedIn.value = answer === 'member'
        if (answer !== 'failure') error.value = null
        status.value = answer === 'failure' ? 'error' : 'success'
      })
      return () => resolve(true)
    }
    beforeEach(() => {
      ready.value = true
      error.value = new Error('The connection dropped')
      status.value = 'error'
    })

    it.each([['member', true], ['guest', false], ['failure', false]] as const)('reads it once more, for all that ask at once, and answers by that: a %s', async (answer, member) => {
      const letGo = readsAs(answer)
      const asked = [useSignedIn()(), useSignedIn()()]
      await flushPromises()
      expect(fetchSession).toHaveBeenCalledTimes(1)

      letGo()
      await expect(Promise.all(asked)).resolves.toEqual([member, member])
      expect(fetchSession).toHaveBeenCalledTimes(1)
    })
  })
})

describe('useSignedInAt', () => {
  const at = (path: string) => useRouter().resolve(path) as unknown as RouteLocationNormalized
  const navigation = () => navigationTargetOf(useNuxtApp())
  const ask = (to: RouteLocationNormalized) => {
    const said = useSignedInAt(to)()
    ready.value = true
    return said
  }

  it.each([true, false])('answers whoever is still on the way there: %s', async (member) => {
    loggedIn.value = member
    const to = at('/account')
    navigation().start(to)
    await expect(ask(to)).resolves.toBe(member)
  })

  it('answers whoever is still on the page', async () => {
    const to = at('/account')
    navigation().start(to)
    navigation().settle(to)
    await expect(ask(useRouter().currentRoute.value)).resolves.toBe(false)
  })

  it('says nothing to whoever is on the way elsewhere, to the same address anew too', async () => {
    for (const next of ['/blog', '/account']) {
      const to = at('/account')
      navigation().start(to)
      navigation().start(at(next))
      await expect(ask(to)).resolves.toBeUndefined()
    }
  })

  it('says nothing once they chose the page they are on', async () => {
    const to = at('/account')
    navigation().start(to)
    await useRouter().push(useRouter().currentRoute.value.fullPath)
    await expect(ask(to)).resolves.toBeUndefined()
  })
})
