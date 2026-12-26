import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h, ref } from 'vue'
import authPlugin from '~/plugins/auth'
import { setTenant } from '~~/test/helpers/tenant'
import { setAnalyticsConsent } from '~~/test/helpers/consent'

const { gtag, metaPixel, tiktokPixel } = vi.hoisted(() => ({
  gtag: vi.fn(),
  metaPixel: { trackCompleteRegistration: vi.fn(), newEventId: vi.fn(() => 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6') },
  tiktokPixel: { trackCompleteRegistration: vi.fn() },
}))
mockNuxtImport('useGoogleTag', () => () => ({ gaId: 'G-TEST123456', gtag }))
mockNuxtImport('useMetaPixel', () => () => metaPixel)
mockNuxtImport('useTikTokPixel', () => () => tiktokPixel)

/**
 * The auth plugin turns every allauth response into ONE navigation:
 * signed in → the page the visitor came for (`?next=`, only if it is a
 * path on this site) or the account; signed out → home, with a toast
 * only when the server ended the session (an explicit logout is
 * silent); reauthentication → the flow page with the current page as
 * `next`.
 *
 * The event rule (`determineAuthChangeEvent`) and the path check
 * (`safeRelativePath`) are unit-tested on their own; this is the
 * wiring. Each test installs a FRESH copy of the plugin on a stand-in
 * app, so the previous auth state it remembers starts empty.
 */
// The session's user, one ref every caller shares, so a test can swap it.
const { sessionUser, signedInSession } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { sessionUser: ref<{ id: number } | null>(null), signedInSession: ref(false) }
})
const { navigateToMock, fetchSession, clearSession, toastAdd } = vi.hoisted(() => ({
  navigateToMock: vi.fn(),
  fetchSession: vi.fn(() => Promise.resolve()),
  clearSession: vi.fn(() => Promise.resolve()),
  toastAdd: vi.fn(),
}))

mockNuxtImport('navigateTo', () => navigateToMock)
mockNuxtImport('useUserSession', () => () => ({
  loggedIn: signedInSession,
  user: sessionUser,
  session: ref({}),
  ready: ref(true),
  fetch: fetchSession,
  clear: clearSession,
}))
mockNuxtImport('useToast', () => () => ({ add: toastAdd, remove: vi.fn(), update: vi.fn(), clear: vi.fn(), toasts: ref([]) }))

// `visit()` navigates for real, and vue-router loads a lazy page component
// before it resolves the navigation — so the first visit to the account
// settings page transformed that page's whole component graph, which under
// the full parallel run outlasted the 5s test budget. These tests read only
// the route, so the pages they pass through are empty components.
const { PageStub } = await vi.hoisted(async () => {
  const { defineComponent } = await import('vue')
  return { PageStub: defineComponent({ render: () => null }) }
})
vi.mock('~/pages/index.vue', () => ({ default: PageStub }))
vi.mock('~/pages/account/login/index.vue', () => ({ default: PageStub }))
vi.mock('~/pages/account/reauthenticate/index.vue', () => ({ default: PageStub }))
vi.mock('~/pages/account/reauthenticate/code/index.vue', () => ({ default: PageStub }))
vi.mock('~/pages/account/2fa/reauthenticate/totp.vue', () => ({ default: PageStub }))
vi.mock('~/pages/account/settings/index.vue', () => ({ default: PageStub }))
vi.mock('~/pages/account/provider/callback.vue', () => ({ default: PageStub }))
vi.mock('~/pages/account/password/reset/key/[key].vue', () => ({ default: PageStub }))
vi.mock('~/pages/account/index.vue', () => ({ default: PageStub }))

type AuthChange = (detail: unknown, explicit?: boolean) => Promise<void>

/** Install the plugin on a stand-in app and return its `auth:change` handler. */
async function install(): Promise<AuthChange> {
  const hooks: Record<string, (payload: unknown) => Promise<void>> = {}
  const app = {
    hook: (name: string, handler: (payload: unknown) => Promise<void>) => { hooks[name] = handler },
    provide: vi.fn(),
    runWithContext: (fn: () => unknown) => fn(),
    $i18n: useNuxtApp().$i18n,
  }
  await (authPlugin as unknown as (app: unknown) => Promise<void>)(app)
  return (detail, explicit) => hooks['auth:change']!({ detail, explicit })
}

const SIGNED_IN = {
  status: 200,
  data: { user: { id: 1, email: 'maria@example.com' }, methods: [{ method: 'password', at: 1 }], flows: [] },
  meta: { is_authenticated: true },
}
const SIGNED_OUT = { status: 401, data: { flows: [{ id: 'login' }] }, meta: { is_authenticated: false } }
const SESSION_GONE = { status: 410, data: { flows: [] }, meta: { is_authenticated: false } }
const REAUTH_REQUIRED = {
  status: 401,
  data: { flows: [{ id: 'reauthenticate' }] },
  meta: { is_authenticated: true },
}

/**
 * Where the plugin's one navigation lands, as the router resolves it —
 * not the argument's shape: a `{ path }` carrying a query resolved to the
 * bare path, which is how `next`'s query used to be lost.
 */
function navigatedTo() {
  expect(navigateToMock).toHaveBeenCalledTimes(1)
  const [target] = navigateToMock.mock.calls[0]!
  const { path, query, fullPath } = useRouter().resolve(target)
  return { path, query, fullPath }
}

async function visit(path: string) {
  await useRouter().replace(path)
}

describe('auth plugin', () => {
  beforeEach(async () => {
    // A store with customer accounts: every page under /account names its gate (`customer-accounts-enabled`).
    setTenant()
    sessionUser.value = null
    signedInSession.value = false
    useState('auth-state').value = undefined
    useState('auth:userInitiatedLogout').value = false
    clearNuxtState(SIGNUP_META_EVENT_ID_STATE)
    await visit('/')
  })

  describe('analytics', () => {
    const google = {
      ...SIGNED_IN,
      data: { ...SIGNED_IN.data, methods: [{ method: 'socialaccount', at: 1, provider: 'google', uid: '123' }] },
      meta: { ...SIGNED_IN.meta, signed_up: true },
    }
    // An e-mail sign-up: its answer is a pending verification without
    // `signed_up` (enumeration protection keeps it identical for a taken
    // address); the verification, the session's first signed-in answer, has it.
    const pending = {
      ...SIGNED_OUT,
      data: { flows: [{ id: 'verify_email', is_pending: true }] },
    }
    const verified = { ...SIGNED_IN, meta: { ...SIGNED_IN.meta, signed_up: true } }

    beforeEach(() => setAnalyticsConsent(true))

    it.each([
      [google, 'sign_up', 'google', [[{ status: 'completed' }, { eventID: 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6' }]], [[]]],
      [SIGNED_IN, 'login', 'email', [], []],
      [verified, 'sign_up', 'email', [[{ status: 'completed' }, { eventID: 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6' }]], [[]]],
    ] as const)('reports %j once as %s', async (answer, event, method, metaCalls, tiktokCalls) => {
      const change = await install()
      await change(answer)
      await change(answer)
      expect(gtag.mock.calls).toEqual([['event', event, { method }]])
      expect(metaPixel.trackCompleteRegistration.mock.calls).toEqual(metaCalls)
      expect(tiktokPixel.trackCompleteRegistration.mock.calls).toEqual(tiktokCalls)
    })

    it('drops a leftover signup Meta event id when an existing account signs in or signs out', async () => {
      const change = await install()
      useState<string | null>(SIGNUP_META_EVENT_ID_STATE).value = '0b8e4c6a5f0d4a399d583f2b1c7a9e10'
      await change(SIGNED_IN)
      expect(useState<string | null>(SIGNUP_META_EVENT_ID_STATE).value).toBeFalsy()

      useState<string | null>(SIGNUP_META_EVENT_ID_STATE).value = '0b8e4c6a5f0d4a399d583f2b1c7a9e10'
      await change(SESSION_GONE, true)
      expect(useState<string | null>(SIGNUP_META_EVENT_ID_STATE).value).toBeFalsy()
    })

    it('reuses the Meta event id minted at signup and clears it', async () => {
      const eventId = '0b8e4c6a5f0d4a399d583f2b1c7a9e10'
      useState<string | null>(SIGNUP_META_EVENT_ID_STATE).value = eventId
      const change = await install()

      await change(verified)

      expect(metaPixel.trackCompleteRegistration).toHaveBeenCalledExactlyOnceWith(
        { status: 'completed' },
        { eventID: eventId },
      )
      expect(useState<string | null>(SIGNUP_META_EVENT_ID_STATE).value).toBeNull()
    })

    it('reports nothing on an answer that is not signed in, whatever its meta says', async () => {
      const change = await install()
      await change(pending)
      await change({ ...pending, meta: { ...pending.meta, signed_up: true } })
      expect(gtag).not.toHaveBeenCalled()
      expect(metaPixel.trackCompleteRegistration).not.toHaveBeenCalled()
      expect(tiktokPixel.trackCompleteRegistration).not.toHaveBeenCalled()
    })

    it('checks consent at the time of each answer', async () => {
      const change = await install()
      setAnalyticsConsent(false)
      await change(verified)
      await change(SIGNED_OUT)
      expect(gtag).not.toHaveBeenCalled()
      setAnalyticsConsent(true)
      await change({ ...verified })
      expect(gtag.mock.calls).toEqual([['event', 'sign_up', { method: 'email' }]])
    })

    it('holds an answer that arrives on a private URL until the visitor has left it', async () => {
      const eventId = '11223344556677889900aabbccddeeff'
      useState<string | null>(SIGNUP_META_EVENT_ID_STATE).value = eventId
      const change = await install()
      await visit('/account/provider/callback')
      await change(google)
      expect(gtag).not.toHaveBeenCalled()
      expect(metaPixel.trackCompleteRegistration).not.toHaveBeenCalled()
      expect(tiktokPixel.trackCompleteRegistration).not.toHaveBeenCalled()
      await visit('/account/password/reset/key/secret-key')
      expect(gtag).not.toHaveBeenCalled()
      expect(metaPixel.trackCompleteRegistration).not.toHaveBeenCalled()
      expect(tiktokPixel.trackCompleteRegistration).not.toHaveBeenCalled()
      await visit('/account')
      expect(gtag.mock.calls).toEqual([['event', 'sign_up', { method: 'google' }]])
      expect(metaPixel.trackCompleteRegistration).toHaveBeenCalledExactlyOnceWith(
        { status: 'completed' },
        { eventID: eventId },
      )
      expect(tiktokPixel.trackCompleteRegistration).toHaveBeenCalledOnce()
      await visit('/')
      expect(gtag).toHaveBeenCalledOnce()
      expect(metaPixel.trackCompleteRegistration).toHaveBeenCalledOnce()
      expect(tiktokPixel.trackCompleteRegistration).toHaveBeenCalledOnce()
    })

    it('still reports to the other trackers and navigates if one throws', async () => {
      const change = await install()
      gtag.mockImplementationOnce(() => {
        throw new Error()
      })
      metaPixel.trackCompleteRegistration.mockImplementationOnce(() => {
        throw new Error()
      })
      await change(verified)
      expect(gtag).toHaveBeenCalledOnce()
      expect(metaPixel.trackCompleteRegistration).toHaveBeenCalledOnce()
      expect(tiktokPixel.trackCompleteRegistration).toHaveBeenCalledOnce()
      expect(navigatedTo().path).toBe('/account')
    })
  })

  describe('on sign-in', () => {
    it.each([
      ['/account/orders?tab=2', '/account/orders?tab=2'],
      // vue-router writes the space as `+`; it reads back as the same query.
      ['/search?q=a%20b&sort=-price#results', '/search?q=a+b&sort=-price#results'],
      ['/cart', '/cart'],
    ])('returns the visitor to next=%s', async (next, expected) => {
      const change = await install()
      await visit(`/account/login?next=${encodeURIComponent(next)}`)

      await change(SIGNED_IN)

      expect(navigatedTo().fullPath).toBe(expected)
    })

    it.each([
      ['https://evil.example/phish'],
      ['//evil.example/phish'],
      ['/\\evil.example'],
      ['javascript:alert(1)'],
      ['account/orders'],
      // Back to the login page would be a loop.
      ['/account/login'],
    ])('ignores next=%s and goes to the account', async (next) => {
      const change = await install()
      await visit(`/account/login?next=${encodeURIComponent(next)}`)

      await change(SIGNED_IN)

      expect(navigatedTo().path).toBe('/account')
    })

    it('forgets the address the shopper gave a sign-in step', async () => {
      useAuthAddress().value = 'maria@example.com'
      await visit('/account/login')
      const authChange = await install()

      await authChange(SIGNED_IN)

      expect(useAuthAddress().value).toBeFalsy()
    })

    it('goes to the account without a next', async () => {
      const change = await install()
      await visit('/account/login')

      await change(SIGNED_IN)

      expect(navigatedTo().path).toBe('/account')
    })

    it('syncs the session before navigating, so the route guard sees the visitor signed in', async () => {
      const change = await install()

      await change(SIGNED_IN)

      expect(fetchSession).toHaveBeenCalledTimes(1)
      expect(fetchSession.mock.invocationCallOrder[0]).toBeLessThan(navigateToMock.mock.invocationCallOrder[0]!)
    })

    it('stays where the shopper is when the page only reads the session they already had', async () => {
      signedInSession.value = true
      await visit('/account/settings')
      const change = await install()

      await change(SIGNED_IN)

      expect(navigateToMock).not.toHaveBeenCalled()
    })

    // The shopper signs in in another tab: this one syncs the session (the
    // `login` broadcast, `websocket.client.ts`) and only then reads it.
    it.each([SIGNED_OUT, SESSION_GONE])('stays where the shopper is when they sign in in another tab', async (earlier) => {
      const change = await install()
      await change(earlier)
      await visit('/account/settings')
      navigateToMock.mockClear()

      signedInSession.value = true
      await change(SIGNED_IN)

      expect(navigateToMock).not.toHaveBeenCalled()
    })

    it('stays where the shopper is when the session turns into another shopper\'s', async () => {
      signedInSession.value = true
      await visit('/account/settings')
      const change = await install()
      await change(SIGNED_IN)

      await change({ ...SIGNED_IN, data: { ...SIGNED_IN.data, user: { id: 2, email: 'other@example.com' } } })

      expect(navigateToMock).not.toHaveBeenCalled()
    })

    // `fetch()` is what turns `loggedIn` on, after the answer arrived.
    it('takes a sign-in for one although the session is synced before it decides', async () => {
      fetchSession.mockImplementation(async () => {
        signedInSession.value = true
      })
      await visit('/account/login')
      const change = await install()

      await change(SIGNED_IN)

      expect(navigatedTo()).toMatchObject({ path: '/account' })
    })

    it('does nothing when the same signed-in state arrives again', async () => {
      const change = await install()
      await change(SIGNED_IN)
      navigateToMock.mockClear()

      await change(SIGNED_IN)

      expect(navigateToMock).not.toHaveBeenCalled()
    })
  })

  describe('on sign-out', () => {
    it('clears the session and goes home, silently, when the visitor logged out', async () => {
      const change = await install()
      await change(SIGNED_IN)
      navigateToMock.mockClear()

      await change(SESSION_GONE, true)

      expect(clearSession).toHaveBeenCalledTimes(1)
      expect(navigatedTo().path).toBe('/')
      expect(toastAdd).not.toHaveBeenCalled()
    })

    it('forgets the address the signed-out shopper was adding', async () => {
      useAddedEmail().value = 'added@example.com'
      const change = await install()
      await change(SIGNED_IN)

      await change(SESSION_GONE, true)

      expect(useAddedEmail().value).toBe('')
    })

    it('forgets the account menus\' standing, which was the signed-out shopper\'s', async () => {
      useNuxtData('account-quick-menu-summary').data.value = { ordersCount: 1, loyalty: null, giftCardBalance: null, businessStatus: null }
      const change = await install()
      await change(SIGNED_IN)

      await change(SESSION_GONE, true)

      expect(useNuxtData('account-quick-menu-summary').data.value).toBeUndefined()
    })

    it('forgets the loyalty balance and history, which were the signed-out shopper\'s', async () => {
      useNuxtData('loyalty-summary').data.value = { pointsBalance: 120 }
      useNuxtData('loyalty-transactions').data.value = { count: 1, results: [] }
      useNuxtData('loyalty-referral').data.value = { code: 'AB12CD34EF' }
      const change = await install()
      await change(SIGNED_IN)

      await change(SESSION_GONE, true)

      expect(useNuxtData('loyalty-summary').data.value).toBeUndefined()
      expect(useNuxtData('loyalty-transactions').data.value).toBeUndefined()
      expect(useNuxtData('loyalty-referral').data.value).toBeUndefined()
    })

    it('forgets the refusal of marketing email ticked on a sign-up form', async () => {
      const refused = useState<boolean | undefined>(MARKETING_OPT_OUT_STATE)
      refused.value = true
      const change = await install()
      await change(SIGNED_IN)

      await change(SESSION_GONE, true)

      expect(refused.value).toBeFalsy()
    })

    it('tells the visitor when the server ended the session', async () => {
      const change = await install()
      await change(SIGNED_IN)
      navigateToMock.mockClear()

      await change(SESSION_GONE)

      expect(navigatedTo().path).toBe('/')
      expect(toastAdd).toHaveBeenCalledTimes(1)
      expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({
        title: useNuxtApp().$i18n.t('auth.session_expired_title'),
        color: 'warning',
      }))
    })

    it('forgets an explicit logout once it has been handled', async () => {
      const change = await install()
      await change(SIGNED_IN)
      await change(SESSION_GONE, true)
      await change(SIGNED_IN)
      toastAdd.mockClear()

      await change(SESSION_GONE)

      expect(toastAdd).toHaveBeenCalledTimes(1)
    })

    it('treats a guest\'s own 401 as signed out, not as a flow to follow', async () => {
      const change = await install()

      await change(SIGNED_OUT)

      expect(navigatedTo().path).toBe('/')
    })
  })

  // A tab that missed another tab's sign-out can take the next shopper's
  // session from an allauth answer, with no sign-out event of its own: the
  // account state it holds is the previous shopper's, so the swap resets it.
  describe('when the session turns into another user', () => {
    it('forgets the previous shopper\'s favourites', async () => {
      sessionUser.value = { id: 7 }
      await install()
      useUserStore().addFavouriteProduct({ id: 100, product: 1 } as CreateProductFavouriteResponse)

      sessionUser.value = { id: 8 }
      await nextTick()

      expect(useUserStore().favouriteProductIds).toEqual({})
    })

    it('lets no answer asked for the shopper before be taken for the new one\'s', async () => {
      sessionUser.value = { id: 7 }
      await install()
      const before = useSameShopper()()

      sessionUser.value = null
      sessionUser.value = { id: 7 }

      expect(before()).toBe(false)
      expect(useSameShopper()()()).toBe(true)
    })

    it('forgets the address the previous shopper was adding', async () => {
      sessionUser.value = { id: 7 }
      await install()
      useAddedEmail().value = 'added@example.com'

      sessionUser.value = { id: 8 }
      await nextTick()

      expect(useAddedEmail().value).toBe('')
    })

    it('reads the data on the page again for the new shopper', async () => {
      sessionUser.value = { id: 7 }
      // A reader of one of the account's keys, as the loyalty page has.
      const Reader = defineComponent({
        async setup() {
          const { data } = await useAsyncData('loyalty-referral', () => Promise.resolve(`code of ${sessionUser.value?.id}`))
          return () => h('p', data.value)
        },
      })
      const page = await mountSuspended(Reader, { route: false })
      await install()

      sessionUser.value = { id: 8 }

      await vi.waitFor(() => expect(page.text()).toBe('code of 8'))
    })

    it.each([
      ['a guest signing in', null, { id: 7 }],
      ['a shopper signing out', { id: 7 }, null],
    ])('leaves %s to its own handler', async (_case, before, after) => {
      sessionUser.value = before
      await install()
      useUserStore().addFavouriteProduct({ id: 100, product: 1 } as CreateProductFavouriteResponse)

      sessionUser.value = after
      await nextTick()

      expect(useUserStore().favouriteProductIds).toEqual({ 1: 100 })
    })
  })

  describe('on reauthentication', () => {
    // The page's path: its query stays behind (`returnTarget`), the
    // settings page marking none of it view state.
    it('sends the visitor to the reauthentication flow with the current page as next', async () => {
      const change = await install()
      await change(SIGNED_IN)
      await visit('/account/settings?section=email')
      navigateToMock.mockClear()

      await change(REAUTH_REQUIRED)

      expect(navigatedTo()).toMatchObject({
        path: '/account/reauthenticate',
        query: { next: '/account/settings' },
      })
    })

    it.each([
      ['an account with no password and no second factor', [{ id: 'reauthenticate_by_code', recipients: [{ email: 'maria@example.com' }] }], '/account/reauthenticate/code'],
      ['an account with a second factor and no password', [{ id: 'reauthenticate_by_code', recipients: [{ email: 'maria@example.com' }] }, { id: 'mfa_reauthenticate', types: ['totp'] }], '/account/2fa/reauthenticate/totp'],
    ])('sends %s to the way it has', async (_account, flows, path) => {
      const change = await install()
      await change(SIGNED_IN)
      await visit('/account/settings')
      navigateToMock.mockClear()

      await change({ ...REAUTH_REQUIRED, data: { flows } })

      expect(navigatedTo()).toMatchObject({ path, query: { next: '/account/settings' } })
    })

    it.each([
      ['/account/settings', '/account/settings'],
      ['/account/settings?section=email', '/account/settings?section=email'],
      ['https://evil.example', '/account'],
    ])('returns to next=%s → %s once reauthenticated', async (next, expected) => {
      const change = await install()
      await change(SIGNED_IN)
      await change(REAUTH_REQUIRED)
      await visit(`/account/reauthenticate?next=${encodeURIComponent(next)}`)
      navigateToMock.mockClear()

      await change(SIGNED_IN)

      expect(navigatedTo().fullPath).toBe(expected)
    })
  })
})
