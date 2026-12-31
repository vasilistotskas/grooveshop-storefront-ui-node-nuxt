import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import type { Ref } from 'vue'
import setupPlugin from '~/plugins/setup'
import { useAuthStore } from '~/stores/auth'
import { useCartStore } from '~/stores/cart'
import { useUserStore } from '~/stores/user'
import { useUserNotificationStore } from '~/stores/userNotification'

/**
 * The client half of the session bootstrap.
 *
 * A normal page loads the allauth session, then the config, the
 * account and the cart, then — after hydration — the sessions list,
 * authenticators and notifications. A page hydrating markup that was
 * cached for EVERYONE (`payload.isCached`, prerendered) must not load
 * anything visitor-specific before hydration, or the client tree stops
 * matching the anonymous HTML: only the config and a guest's
 * cookie-bound cart are restored, once suspense resolves, and signing
 * in restores the rest through the `loggedIn` watcher.
 *
 * The server half — a cached render never fetching the triggering
 * visitor's session or cart — is asserted end to end in
 * test/e2e/pageRenders.ts: `import.meta.server` is false in
 * this environment.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const { session, syncFromUser } = vi.hoisted(() => ({
  session: { loggedIn: undefined as undefined | Ref<boolean> },
  syncFromUser: vi.fn(() => Promise.resolve()),
}))
mockNuxtImport('useUserSession', () => () => {
  session.loggedIn ??= ref(false)
  return {
    loggedIn: session.loggedIn,
    user: ref(null),
    session: ref({}),
    ready: ref(true),
    error: ref(null),
    fetch: vi.fn(() => Promise.resolve()),
    clear: vi.fn(() => Promise.resolve()),
  }
})
mockNuxtImport('useUserLanguage', () => () => ({ syncFromUser }))
const { readyOptions } = vi.hoisted(() => ({ readyOptions: vi.fn() }))
mockNuxtImport('onNuxtReady', original => (callback: () => void, options?: { timeout?: number }) => {
  readyOptions(options)
  original(callback, options)
})

type Hook = () => Promise<void>

/** Run the plugin against a stand-in app with `payload`; returns its hooks. */
async function run(payload: Record<string, unknown>) {
  const hooks: Record<string, Hook> = {}
  const app = {
    payload,
    hook: (name: string, handler: Hook) => { hooks[name] = handler },
  }
  await (setupPlugin as unknown as (app: unknown) => Promise<void>)(app)
  await flushPromises()
  return hooks
}

function spyStores() {
  const auth = useAuthStore()
  const user = useUserStore()
  const cart = useCartStore()
  const notifications = useUserNotificationStore()
  return {
    setupConfig: vi.spyOn(auth, 'setupConfig').mockResolvedValue(undefined as never),
    setupSession: vi.spyOn(auth, 'setupSession').mockResolvedValue(undefined as never),
    setupSessions: vi.spyOn(auth, 'setupSessions').mockResolvedValue(undefined as never),
    setupAuthenticators: vi.spyOn(auth, 'setupAuthenticators').mockResolvedValue(undefined as never),
    setupAccount: vi.spyOn(user, 'setupAccount').mockResolvedValue(undefined as never),
    setupCart: vi.spyOn(cart, 'setupCart').mockResolvedValue(undefined as never),
    refreshCart: vi.spyOn(cart, 'refreshCart').mockResolvedValue('cart'),
    cleanCartState: vi.spyOn(cart, 'cleanCartState').mockResolvedValue(undefined as never),
    setupNotifications: vi.spyOn(notifications, 'setupNotifications').mockResolvedValue(undefined as never),
  }
}

/** What was asked of the stores so far, each call once more. */
const asked = (stores: ReturnType<typeof spyStores>) =>
  Object.entries(stores).flatMap(([action, spy]) => spy.mock.calls.map(() => action))

const FRESH = { serverRendered: true }
const CACHED = { serverRendered: true, isCached: true }
const PRERENDERED = { serverRendered: true, prerenderedAt: 1767225600000 }

describe('setup plugin', () => {
  let stores: ReturnType<typeof spyStores>

  beforeEach(() => {
    clearNuxtData()
    session.loggedIn = ref(false)
    useCartStore().loaded = false
    useAuthStore().status.config = 'idle'
    stores = spyStores()
  })

  describe('on a freshly rendered page', () => {
    it('loads the config, session, account and cart, then the rest after hydration', async () => {
      await run(FRESH)

      for (const action of ['setupConfig', 'setupSession', 'setupAccount', 'setupCart'] as const) {
        expect(stores[action], action).toHaveBeenCalledTimes(1)
      }
      await vi.waitFor(() => {
        for (const action of ['setupSessions', 'setupAuthenticators', 'setupNotifications'] as const) {
          expect(stores[action], action).toHaveBeenCalledTimes(1)
        }
      })
      // The server redirected already (`saved-language.global.ts`): switching
      // here, before hydration, would redraw the page it sent.
      expect(syncFromUser).not.toHaveBeenCalled()
    })

    // Another answer than the page was drawn from, in the store while it
    // hydrates, leaves the checkout's button as the server drew it.
    it('takes the cart the server read as it came, and reads it again once the page has hydrated', async () => {
      const nuxtApp = useNuxtApp()
      nuxtApp.isHydrating = true
      useCartStore().loaded = true
      try {
        await run(FRESH)
        await new Promise<void>(resolve => requestIdleCallback(() => resolve()))
        expect(stores.setupCart).not.toHaveBeenCalled()
        expect(stores.refreshCart).not.toHaveBeenCalled()

        await nuxtApp.callHook('app:suspense:resolve')
        await vi.waitFor(() => expect(stores.refreshCart).toHaveBeenCalledTimes(1))
        expect(stores.setupCart).not.toHaveBeenCalled()
      }
      finally {
        nuxtApp.isHydrating = false
      }
    })

    // A page that is never idle would otherwise never get them.
    it('gives the wait for an idle moment a limit', async () => {
      await run(FRESH)

      expect(readyOptions).toHaveBeenCalledExactlyOnceWith({ timeout: 2000 })
    })

    // In the store while the page hydrates, the sessions are drawn over the
    // server's markup, which was made without them.
    it('leaves the rest alone until the page has hydrated', async () => {
      const nuxtApp = useNuxtApp()
      nuxtApp.isHydrating = true
      try {
        await run(FRESH)
        // Past an idle callback: nothing is on a timer that could still fire.
        await new Promise<void>(resolve => requestIdleCallback(() => resolve()))

        expect(stores.setupSessions).not.toHaveBeenCalled()
        expect(stores.setupAuthenticators).not.toHaveBeenCalled()
        expect(stores.setupNotifications).not.toHaveBeenCalled()

        await nuxtApp.callHook('app:suspense:resolve')
        await vi.waitFor(() => expect(stores.setupSessions).toHaveBeenCalledTimes(1))
      }
      finally {
        nuxtApp.isHydrating = false
      }
    })

    // allauth may answer it with the session's new name, and refuses the old one from then on.
    it('reads the session first, and nothing beside it', async () => {
      const { promise, resolve } = Promise.withResolvers<never>()
      stores.setupSession.mockReturnValue(promise)
      const running = run(FRESH)
      await flushPromises()
      expect(asked(stores)).toEqual(['setupSession'])

      resolve(undefined as never)
      await running
      expect(asked(stores)).toEqual(expect.arrayContaining(['setupConfig', 'setupAccount', 'setupCart']))
    })

    // All three calls start eagerly either way; what `allSettled` buys is
    // that the failure is handled. Under `Promise.all` the rejection goes
    // unhandled, which vitest reports as an error and fails the run.
    it('still loads the rest when one deferred call fails', async () => {
      stores.setupSessions.mockRejectedValue(new Error('401'))

      await run(FRESH)

      await vi.waitFor(() => {
        expect(stores.setupAuthenticators).toHaveBeenCalledTimes(1)
        expect(stores.setupNotifications).toHaveBeenCalledTimes(1)
      })
    })
  })

  describe.each([
    ['cached for every visitor', CACHED],
    ['prerendered', PRERENDERED],
  ])('on a page %s', (_case, payload) => {
    it('loads nothing visitor-specific before hydration', async () => {
      await run(payload)

      for (const action of Object.keys(stores) as Array<keyof typeof stores>) {
        expect(stores[action], action).not.toHaveBeenCalled()
      }
    })

    it('restores only the config and a guest\'s cart once hydrated', async () => {
      const hooks = await run(payload)

      await hooks['app:suspense:resolve']!()

      expect(stores.setupConfig).toHaveBeenCalledTimes(1)
      expect(stores.setupCart).toHaveBeenCalledTimes(1)
      for (const action of ['setupSession', 'setupAccount', 'setupSessions', 'setupAuthenticators', 'setupNotifications'] as const) {
        expect(stores[action], action).not.toHaveBeenCalled()
      }
    })

    // As nuxt-auth-utils' own hook does it, right before this one.
    it('reads a signed-in visitor\'s session first, and nothing beside it', async () => {
      const { promise, resolve } = Promise.withResolvers<never>()
      stores.setupSession.mockReturnValue(promise)
      const hooks = await run(payload)

      session.loggedIn!.value = true
      await hooks['app:suspense:resolve']!()
      await flushPromises()
      expect(asked(stores)).toEqual(['setupSession'])

      resolve(undefined as never)
      await flushPromises()
      expect(asked(stores).toSorted()).toEqual(['setupAccount', 'setupAuthenticators', 'setupCart', 'setupConfig', 'setupNotifications', 'setupSession', 'setupSessions'])
    })
  })

  describe('when the visitor signs in or out later', () => {
    it('does not read again a config the page has', async () => {
      await run(FRESH)
      useAuthStore().status.config = 'success'

      session.loggedIn!.value = true
      await flushPromises()

      expect(stores.setupConfig).toHaveBeenCalledTimes(1)
    })

    it('restores the session, account and cart on sign-in, even if one account call fails', async () => {
      await run(CACHED)
      stores.setupAccount.mockRejectedValue(new Error('500'))

      session.loggedIn!.value = true
      await nextTick()
      await flushPromises()

      for (const action of ['setupSession', 'setupSessions', 'setupAuthenticators', 'setupNotifications', 'setupCart'] as const) {
        expect(stores[action], action).toHaveBeenCalledTimes(1)
      }
      expect(syncFromUser).toHaveBeenCalledTimes(1)
    })

    it('clears the cart on sign-out', async () => {
      session.loggedIn = ref(true)
      await run(FRESH)

      session.loggedIn.value = false
      await nextTick()
      await flushPromises()

      expect(stores.cleanCartState).toHaveBeenCalledTimes(1)
    })
  })
})
