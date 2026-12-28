import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref, watch } from 'vue'

/**
 * The server's half of the auth plugin's watch on who is signed in: a server
 * render never loads a page anew. `import.meta.client` is unset here, as on a
 * server, and always set in the `nuxt` project, which holds the browser's half
 * (`test/nuxt/plugins/auth.spec.ts`).
 */
const reload = vi.fn()
const user = ref<{ id: number } | null>(null)
const provide = vi.fn()

beforeEach(() => {
  user.value = { id: 7 }
  vi.stubGlobal('defineNuxtPlugin', <T>(plugin: T) => plugin)
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('watch', watch)
  vi.stubGlobal('reloadNuxtApp', reload)
  vi.stubGlobal('usePrivatePreview', () => null)
  vi.stubGlobal('useUserSession', () => ({ user, loggedIn: ref(true), fetch: vi.fn(), clear: vi.fn() }))
  vi.stubGlobal('useAuthStore', () => ({}))
  vi.stubGlobal('useUserStore', () => ({}))
  vi.stubGlobal('useUserNotificationStore', () => ({}))
  vi.stubGlobal('useState', (_key: string, init?: () => unknown) => ref(init?.()))
  vi.stubGlobal('SHOPPER_TURN_STATE', 'shopper-turn')
  vi.stubGlobal('useTrackingAllowed', () => ref(false))
})

describe('auth plugin on the server', () => {
  it('loads no page anew when the session turns into another user\'s', async () => {
    const { default: plugin } = await import('~/plugins/auth')
    await (plugin as unknown as { setup: (app: unknown) => Promise<void> }).setup({ hook: vi.fn(), provide })

    user.value = { id: 8 }
    await nextTick()

    // The plugin ran to its end, so there is no watch it never reached.
    expect(provide).toHaveBeenCalledWith('authState', expect.anything())
    expect(reload).not.toHaveBeenCalled()
  })
})
