import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'

/**
 * `useSignInThen` runs the tap a guest made once they have signed in, after
 * the render that follows the session: what the caller derives from the
 * session and passes down (a user id as a prop) has caught up by then.
 */
const { loggedIn, user } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { loggedIn: ref(false), user: ref<{ id: number } | null>(null) }
})
// The full surface: the app's auth plugin reads it at boot.
mockNuxtImport('useUserSession', () => () => ({
  loggedIn,
  user,
  session: ref({}),
  ready: ref(true),
  error: ref(null),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))

/** The user id a child was given when the resumed tap ran, as it rendered it. */
async function resumedWith() {
  const seen: string[] = []
  const Child = defineComponent({
    props: { userId: { type: Number, default: undefined } },
    setup: props => () => h('span', String(props.userId ?? 'guest')),
  })
  let ask!: () => void
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      const signIn = useSignInThen(async () => {
        seen.push(wrapper.text())
      })
      ask = signIn.ask
      return () => h('div', h(Child, { userId: user.value?.id }))
    },
  }), { route: false })
  return { ask, seen }
}

describe('useSignInThen', () => {
  beforeEach(() => {
    loggedIn.value = false
    user.value = null
  })

  it('runs the tap once the shopper signed in, after the render that gives the child their user id', async () => {
    const { ask, seen } = await resumedWith()

    ask()
    user.value = { id: 7 }
    loggedIn.value = true
    await flushPromises()

    expect(seen).toEqual(['7'])
  })
})
