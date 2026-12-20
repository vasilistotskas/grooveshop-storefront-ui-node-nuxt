import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'

/**
 * A guest's sign-in dialog closes itself once the session arrives. The
 * dialogs are lazy components mounted when opened, so the session can
 * arrive first (another tab signed in while the dialog's chunk loaded).
 */
const { loggedIn } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { loggedIn: ref(false) }
})
// The full surface: the app's auth plugin reads it at boot.
mockNuxtImport('useUserSession', () => () => ({
  loggedIn,
  user: ref(null),
  session: ref({}),
  ready: ref(true),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))

/** A dialog's open state, as the drawing that opened it holds it. */
async function mountDialog() {
  const isOpen = ref<boolean | undefined>(true)
  await mountSuspended(defineComponent({
    setup() {
      useCloseOnSignIn(isOpen)
      return () => h('div')
    },
  }), { route: false })
  return isOpen
}

describe('useCloseOnSignIn', () => {
  beforeEach(() => {
    loggedIn.value = false
  })

  it('keeps the dialog open for a guest, and closes it once the session arrives', async () => {
    const isOpen = await mountDialog()
    expect(isOpen.value).toBe(true)

    loggedIn.value = true
    await flushPromises()

    expect(isOpen.value).toBe(false)
  })

  it('closes a dialog that mounts after the session arrived', async () => {
    loggedIn.value = true

    const isOpen = await mountDialog()

    expect(isOpen.value).toBe(false)
  })
})
