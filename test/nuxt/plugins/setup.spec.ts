import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { computed, defineComponent, h, nextTick, ref } from 'vue'
import type { Ref } from 'vue'
import setupPlugin from '~/plugins/setup'
import { useAuthStore } from '~/stores/auth'
import { useCartStore } from '~/stores/cart'
import { useUserStore } from '~/stores/user'
import { useUserNotificationStore } from '~/stores/user-notification'
import { makeAuthenticator, makeSessionResponse } from '~~/test/fixtures/allauth'
import { makeCart } from '~~/test/fixtures/cart'
import { makeNotificationUserDetail, makeUserDetails } from '~~/test/fixtures/user'
import { setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * The client half of the session bootstrap.
 *
 * A normal page loads the allauth config and the session, then the
 * account and the cart, then — after hydration — the sessions list,
 * authenticators and notifications. A page hydrating markup that was
 * cached for EVERYONE (`payload.isCached`, prerendered) must not load
 * anything visitor-specific before hydration, or the client tree stops
 * matching the anonymous HTML: only the config and a guest's
 * cookie-bound cart are restored, once suspense resolves, and signing
 * in restores the rest through the watch of who is signed in.
 *
 * That watch goes by the signed-in user's id. A guest signing in keeps the
 * cart, a sign-out lets it go, and another account taking the tab with no
 * sign-out between drops everything of the one before and reads it anew.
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
  session: { user: undefined as undefined | Ref<{ id: number } | null> },
  syncFromUser: vi.fn(() => Promise.resolve()),
}))
mockNuxtImport('useUserSession', () => () => {
  session.user ??= ref(null)
  const user = session.user
  return {
    // As nuxt-auth-utils: signed in is having a user.
    loggedIn: computed(() => Boolean(user.value)),
    user,
    session: ref({}),
    ready: ref(true),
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

const FRESH = { serverRendered: true }
const CACHED = { serverRendered: true, isCached: true }
const PRERENDERED = { serverRendered: true, prerenderedAt: 1767225600000 }

/** What a sign-in runs. */
const SIGN_IN_READS = ['setupSession', 'setupAccount', 'setupSessions', 'setupAuthenticators', 'setupNotifications', 'setupCart'] as const

/** The session's user becomes `user`, as `fetch()` leaves it, and the watch runs as far as it can. */
async function become(user: { id: number } | null) {
  session.user!.value = user
  await nextTick()
  await flushPromises()
}

/** A promise the test settles when it says. */
function held() {
  let release!: () => void
  const promise = new Promise<void>((resolve) => {
    release = resolve
  })
  return { promise, release }
}

function notificationsPage(notificationId: number): Pagination<NotificationUserDetail> {
  return {
    count: 1,
    links: { next: null, previous: null },
    results: [makeNotificationUserDetail({ id: notificationId, notification: { id: notificationId } })],
  }
}

describe('setup plugin', () => {
  let stores: ReturnType<typeof spyStores>

  beforeEach(() => {
    clearNuxtData()
    session.user = ref(null)
    useForgetShopper()()
    useCartStore().cart = null
    useCartStore().loaded = false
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

    it('loads the config and session before the account and cart', async () => {
      await run(FRESH)

      const last = Math.max(...stores.setupConfig.mock.invocationCallOrder, ...stores.setupSession.mock.invocationCallOrder)
      expect(stores.setupAccount.mock.invocationCallOrder[0]).toBeGreaterThan(last)
      expect(stores.setupCart.mock.invocationCallOrder[0]).toBeGreaterThan(last)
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

    it('leaves a signed-in visitor\'s cart to the sign-in watcher', async () => {
      session.user = ref({ id: 7 })
      const hooks = await run(payload)

      await hooks['app:suspense:resolve']!()

      expect(stores.setupConfig).toHaveBeenCalledTimes(1)
      expect(stores.setupCart).not.toHaveBeenCalled()
    })
  })

  describe('when who is signed in changes', () => {
    it.each([
      // Django's sign-in takes the guest's cart over: wiped here, it would be gone.
      ['a guest signing in', null, { id: 7 }, { cartLetGo: 0, reads: 1 }],
      ['a shopper signing out', { id: 7 }, null, { cartLetGo: 1, reads: 0 }],
      ['another shopper taking the tab', { id: 7 }, { id: 8 }, { cartLetGo: 1, reads: 1 }],
      // `fetch()` gives a new object each time.
      ['a new session of the same shopper', { id: 7 }, { id: 7 }, { cartLetGo: 0, reads: 0 }],
    ])('on %s', async (_change, before, after, expected) => {
      session.user = ref(before)
      await run(CACHED)

      await become(after)

      expect(stores.cleanCartState).toHaveBeenCalledTimes(expected.cartLetGo)
      for (const action of SIGN_IN_READS) {
        expect(stores[action], action).toHaveBeenCalledTimes(expected.reads)
      }
      expect(syncFromUser).toHaveBeenCalledTimes(expected.reads)
    })

    it('restores the rest on sign-in even if one account call fails', async () => {
      await run(CACHED)
      stores.setupAccount.mockRejectedValue(new Error('500'))

      await become({ id: 7 })

      expect(stores.setupCart).toHaveBeenCalledTimes(1)
      expect(syncFromUser).toHaveBeenCalledTimes(1)
    })

    it('keeps what a guest holds when they sign in', async () => {
      await run(CACHED)
      useUserStore().addFavouriteProduct({ id: 100, product: 1 } as CreateProductFavouriteResponse)

      await become({ id: 7 })

      expect(useUserStore().favouriteProductIds).toEqual({ 1: 100 })
    })

    // A tab that missed the logout broadcast takes the next shopper's session
    // with `loggedIn` true throughout.
    it('drops all of the shopper before at once when another takes the tab, waiting for nothing', async () => {
      session.user = ref({ id: 7 })
      await run(CACHED)
      stores.cleanCartState.mockRestore()
      stores.setupSession.mockReturnValue(new Promise(() => {}))
      setTenantFeatures({ cart: true })
      const auth = useAuthStore()
      const user = useUserStore()
      const cart = useCartStore()
      const notifications = useUserNotificationStore()
      cart.cart = makeCart()
      user.account = makeUserDetails({ id: 7 })
      user.addFavouriteProduct({ id: 100, product: 1 } as CreateProductFavouriteResponse)
      notifications.notifications = notificationsPage(101)
      auth.session = makeSessionResponse({ user: { id: 7 } }).data
      auth.sessions = [{ id: 1, is_current: true, user_agent: 'Firefox', ip: '10.0.0.1', created_at: 1_700_000_000 }]
      auth.authenticators = [makeAuthenticator('totp')]
      useAddedEmail().value = 'added@example.com'
      const typed = useState<object | undefined>(STORE_FORMS_STATE, () => ({}))
      typed.value = { 'page:quote#form': { values: { name: 'Μαρία' } } }

      session.user.value = { id: 8 }
      await nextTick()

      expect(cart.cart).toBeNull()
      expect(user.account).toBeNull()
      expect(user.favouriteProductIds).toEqual({})
      expect(notifications.notifications).toBeUndefined()
      expect(auth.session).toBeUndefined()
      expect(auth.sessions).toEqual([])
      expect(auth.authenticators).toBeUndefined()
      expect(useAddedEmail().value).toBe('')
      expect(typed.value ?? {}).toEqual({})
    })

    it('reads the data on the page again for the new shopper', async () => {
      session.user = ref({ id: 7 })
      // A reader of one of the account's keys, as the loyalty page has.
      const Reader = defineComponent({
        async setup() {
          const { data } = await useAsyncData('loyalty-referral', () => Promise.resolve(`code of ${session.user!.value?.id}`))
          return () => h('p', data.value)
        },
      })
      const page = await mountSuspended(Reader, { route: false })
      await run(CACHED)

      session.user.value = { id: 8 }

      await vi.waitFor(() => expect(page.text()).toBe('code of 8'))
    })

    // The first one's reads are still out when the second takes the tab: what
    // was not started yet is the last one's to run, once.
    it.each([
      { waitsOn: 'setupSession' as const, session: 2, account: 1, cart: 1 },
      { waitsOn: 'setupAccount' as const, session: 2, account: 2, cart: 1 },
      { waitsOn: 'setupCart' as const, session: 2, account: 2, cart: 2 },
    ])('a second swap during the $waitsOn of the first leaves the rest to the last shopper', async ({ waitsOn, ...calls }) => {
      session.user = ref({ id: 7 })
      await run(CACHED)
      const first = held()
      stores[waitsOn].mockReturnValueOnce(first.promise as never)

      await become({ id: 8 })
      await become({ id: 9 })
      first.release()
      await flushPromises()

      expect(stores.setupSession).toHaveBeenCalledTimes(calls.session)
      for (const action of ['setupAccount', 'setupSessions', 'setupAuthenticators', 'setupNotifications'] as const) {
        expect(stores[action], action).toHaveBeenCalledTimes(calls.account)
      }
      expect(stores.setupCart).toHaveBeenCalledTimes(calls.cart)
      expect(syncFromUser).toHaveBeenCalledTimes(1)
    })

    // The boot's own session read can be what finds the other shopper.
    it('sees another shopper take the tab while the app boots', async () => {
      session.user = ref({ id: 7 })
      stores.setupSession.mockImplementationOnce(async () => {
        session.user!.value = { id: 8 }
      })

      await run(FRESH)

      expect(stores.cleanCartState).toHaveBeenCalledTimes(1)
    })

    it.each([
      {
        read: 'setupSession' as const,
        url: `${ALLAUTH_AUTH_URL}/session`,
        answer: (id: number) => makeSessionResponse({ user: { id } }),
        holds: () => useAuthStore().session?.user.id,
      },
      {
        read: 'setupSessions' as const,
        url: `${ALLAUTH_AUTH_URL}/sessions`,
        answer: (id: number) => ({ status: 200, data: [{ id, is_current: true, user_agent: 'Firefox', ip: '10.0.0.1', created_at: 1_700_000_000 }] }),
        holds: () => useAuthStore().sessions[0]?.id,
      },
      {
        read: 'setupAuthenticators' as const,
        url: `${ALLAUTH_ACCOUNT_URL}/authenticators`,
        answer: (id: number) => ({ status: 200, data: [makeAuthenticator('totp', { created_at: id })] }),
        holds: () => useAuthStore().authenticators?.[0]?.created_at,
      },
      {
        read: 'setupAccount' as const,
        url: '/api/user/account/*',
        answer: (id: number) => makeUserDetails({ id }),
        holds: () => useUserStore().account?.id,
      },
      {
        read: 'setupNotifications' as const,
        url: '/api/user/account/*',
        answer: (id: number) => notificationsPage(id),
        holds: () => useUserNotificationStore().notificationIds[0],
      },
    ])('takes no answer of $read for the shopper before', async ({ read, url, answer, holds }) => {
      session.user = ref({ id: 7 })
      await run(CACHED)
      stores[read].mockRestore()
      const late = held()
      api.routes({
        [url]: () => {
          const asker = session.user!.value!.id
          return asker === 7 ? late.promise.then(() => answer(7)) : answer(asker)
        },
      })
      const reading = read === 'setupAccount'
        ? useUserStore().setupAccount()
        : read === 'setupNotifications'
          ? useUserNotificationStore().setupNotifications()
          : useAuthStore()[read]()

      await become({ id: 8 })
      expect(holds()).toBe(8)
      late.release()
      await reading

      expect(holds()).toBe(8)
    })
  })
})
