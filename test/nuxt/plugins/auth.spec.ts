import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mockNuxtImport, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { effectScope, ref, type EffectScope } from 'vue'
import authPlugin from '~/plugins/auth'
import { setTenant } from '~~/test/helpers/tenant'
import { setAnalyticsConsent } from '~~/test/helpers/consent'
import { makeAllAuthSession } from '~~/test/fixtures/allauth'
import { fakePush, removeFakePush } from '~~/test/helpers/webPush'

const { gtag, metaPixel, tiktokPixel } = vi.hoisted(() => ({
  gtag: vi.fn(),
  metaPixel: { trackCompleteRegistration: vi.fn() },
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
const { sessionUser, signedInSession, sessionReady, sessionError } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { sessionUser: ref<{ id: number } | null>(null), signedInSession: ref(false), sessionReady: ref(true), sessionError: ref<Error | null>(null) }
})
const { moveShopperToMock, fetchSession, clearSession, toastAdd, toastRemove, reload } = vi.hoisted(() => ({
  reload: vi.fn(),
  moveShopperToMock: vi.fn(),
  fetchSession: vi.fn(() => Promise.resolve()),
  clearSession: vi.fn(() => Promise.resolve()),
  toastAdd: vi.fn(),
  toastRemove: vi.fn(),
}))

// The guards of the pages `visit()` goes through.
mockNuxtImport('navigateTo', () => vi.fn())
mockNuxtImport('moveShopperTo', () => moveShopperToMock)
mockNuxtImport('useUserSession', () => () => ({
  loggedIn: signedInSession,
  user: sessionUser,
  session: ref({}),
  ready: sessionReady,
  error: sessionError,
  fetch: fetchSession,
  clear: clearSession,
}))
mockNuxtImport('reloadNuxtApp', () => reload)
mockNuxtImport('useToast', () => () => ({ add: toastAdd, remove: toastRemove, update: vi.fn(), clear: vi.fn(), toasts: ref([]) }))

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

/** What a copy installed by a test watches ends with that test: the app's own copy is the only one left. */
let installed: EffectScope

/** Install the plugin on a stand-in app and return its `auth:change` handler. */
async function install(): Promise<AuthChange> {
  const hooks: Record<string, (payload: unknown) => Promise<void>> = {}
  const app = {
    hook: (name: string, handler: (payload: unknown) => Promise<void>) => { hooks[name] = handler },
    provide: vi.fn(),
    runWithContext: (fn: () => unknown) => fn(),
    $i18n: useNuxtApp().$i18n,
  }
  await installed.run(() => (authPlugin as unknown as (app: unknown) => Promise<void>)(app))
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
  expect(moveShopperToMock).toHaveBeenCalledTimes(1)
  const [target] = moveShopperToMock.mock.calls[0]!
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
    installed = effectScope()
    sessionUser.value = null
    signedInSession.value = false
    sessionReady.value = true
    sessionError.value = null
    useState('auth-state').value = undefined
    useState('auth:userInitiatedLogout').value = false
    await visit('/')
  })

  afterEach(() => {
    installed.stop()
  })

  describe('analytics', () => {
    const google = {
      ...SIGNED_IN,
      data: { ...SIGNED_IN.data, methods: [{ method: 'socialaccount', at: 1, provider: 'google', uid: '123' }] },
      meta: { ...SIGNED_IN.meta, signed_up: true, signed_up_event_id: 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6' },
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
      // Reported to Meta by Django too, under the id it says.
      [google, 'sign_up', 'google', [[{ status: 'completed' }, { eventID: 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6' }]], [[]]],
      [SIGNED_IN, 'login', 'email', [], []],
      // By the pixel alone, which gives its event an id of its own.
      [verified, 'sign_up', 'email', [[{ status: 'completed' }, { eventID: undefined }]], [[]]],
    ] as const)('reports %j once as %s', async (answer, event, method, metaCalls, tiktokCalls) => {
      const change = await install()
      await change(answer)
      await change(answer)
      expect(gtag.mock.calls).toEqual([['event', event, { method }]])
      expect(metaPixel.trackCompleteRegistration.mock.calls).toEqual(metaCalls)
      expect(tiktokPixel.trackCompleteRegistration.mock.calls).toEqual(tiktokCalls)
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
        { eventID: google.meta.signed_up_event_id },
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
      expect(fetchSession.mock.invocationCallOrder[0]).toBeLessThan(moveShopperToMock.mock.invocationCallOrder[0]!)
    })

    it('stays where the shopper is when the page only reads the session they already had', async () => {
      signedInSession.value = true
      await visit('/account/settings')
      const change = await install()

      await change(SIGNED_IN)

      expect(moveShopperToMock).not.toHaveBeenCalled()
    })

    // The shopper signs in in another tab: this one syncs the session (the
    // `login` broadcast, `websocket.client.ts`) and only then reads it.
    it.each([SIGNED_OUT, SESSION_GONE])('stays where the shopper is when they sign in in another tab', async (earlier) => {
      const change = await install()
      await change(earlier)
      await visit('/account/settings')
      moveShopperToMock.mockClear()

      signedInSession.value = true
      await change(SIGNED_IN)

      expect(moveShopperToMock).not.toHaveBeenCalled()
    })

    it('stays where the shopper is when the session turns into another shopper\'s', async () => {
      signedInSession.value = true
      await visit('/account/settings')
      const change = await install()
      await change(SIGNED_IN)

      await change({ ...SIGNED_IN, data: { ...SIGNED_IN.data, user: { id: 2, email: 'other@example.com' } } })

      expect(moveShopperToMock).not.toHaveBeenCalled()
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
      moveShopperToMock.mockClear()

      await change(SIGNED_IN)

      expect(moveShopperToMock).not.toHaveBeenCalled()
    })
  })

  describe('on sign-out', () => {
    it('clears the session and goes home, silently, when the visitor logged out', async () => {
      const change = await install()
      await change(SIGNED_IN)
      moveShopperToMock.mockClear()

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

    it('forgets what the signed-out shopper typed in a form of the store', async () => {
      const typed = useState<object | undefined>(STORE_FORMS_STATE, () => ({}))
      typed.value = { 'page:quote#form': { values: { name: 'Μαρία' } } }
      const change = await install()
      await change(SIGNED_IN)

      await change(SESSION_GONE, true)

      expect(typed.value ?? {}).toEqual({})
    })

    it('forgets the account menus\' standing, which was the signed-out shopper\'s', async () => {
      useNuxtData('account-quick-menu-summary').data.value = { ordersCount: 1, loyalty: null, giftCardBalance: null, businessStatus: null }
      const change = await install()
      await change(SIGNED_IN)

      await change(SESSION_GONE, true)

      expect(useNuxtData('account-quick-menu-summary').data.value).toBeUndefined()
    })

    it('forgets the loyalty balance and history, which were the signed-out shopper\'s', async () => {
      useNuxtData('loyalty-summary-el').data.value = { pointsBalance: 120 }
      useNuxtData('loyalty-summary-en').data.value = { pointsBalance: 120 }
      useNuxtData('loyalty-transactions').data.value = { count: 1, results: [] }
      useNuxtData('loyalty-referral').data.value = { code: 'AB12CD34EF' }
      const change = await install()
      await change(SIGNED_IN)

      await change(SESSION_GONE, true)

      expect(useNuxtData('loyalty-summary-el').data.value).toBeUndefined()
      expect(useNuxtData('loyalty-summary-en').data.value).toBeUndefined()
      expect(useNuxtData('loyalty-transactions').data.value).toBeUndefined()
      expect(useNuxtData('loyalty-referral').data.value).toBeUndefined()
    })

    it('forgets the count of unseen notifications, which was the signed-out shopper\'s', async () => {
      useNuxtData('unseenNotificationsCount').data.value = { count: 3 }
      const change = await install()
      await change(SIGNED_IN)

      await change(SESSION_GONE, true)

      expect(useNuxtData('unseenNotificationsCount').data.value).toBeUndefined()
    })

    it('clears what a read writes while the session is being ended', async () => {
      const auth = useAuthStore()
      const change = await install()
      await change(SIGNED_IN)
      // A read asked before the sign-out answers while the session is still there.
      clearSession.mockImplementationOnce(async () => {
        auth.sessions = [makeAllAuthSession({ id: 2 })]
      })

      await change(SESSION_GONE, true)

      expect(clearSession).toHaveBeenCalledTimes(1)
      expect(auth.sessions).toEqual([])
    })

    it('clears what the tab keeps also when the session could not be ended', async () => {
      const auth = useAuthStore()
      auth.sessions = [makeAllAuthSession({ id: 2 })]
      const change = await install()
      await change(SIGNED_IN)
      clearSession.mockRejectedValueOnce(new Error('offline'))

      await change(SESSION_GONE, true)

      expect(clearSession).toHaveBeenCalledTimes(1)
      expect(auth.sessions).toEqual([])
    })

    it.each([
      ['a network error', new TypeError('Failed to fetch')],
      ['a 502 from the server', Object.assign(new Error('Bad Gateway'), { status: 502 })],
    ])('drops tab state and offers a page reload when clearing the session fails with %s', async (_kind, error) => {
      const auth = useAuthStore()
      const user = useUserStore()
      auth.sessions = [makeAllAuthSession({ id: 2 })]
      user.blogLikedPosts = [5]
      useNuxtData('unseenNotificationsCount').data.value = { count: 3 }
      useState('shop-chat-messages').value = [{ id: 'm1', role: 'user', text: 'γεια' }]
      signedInSession.value = true
      const change = await install()
      await change(SIGNED_IN)
      moveShopperToMock.mockClear()
      clearSession.mockRejectedValueOnce(error)

      await change(SESSION_GONE, true)

      const { t } = useNuxtApp().$i18n
      expect(clearSession).toHaveBeenCalledTimes(1)
      expect(auth.sessions).toEqual([])
      expect(user.blogLikedPosts).toEqual([])
      expect(useNuxtData('unseenNotificationsCount').data.value).toBeUndefined()
      expect(useState('shop-chat-messages').value).toEqual([])
      expect(moveShopperToMock).not.toHaveBeenCalled()
      expect(toastAdd).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
        id: 'auth:signed-out-reload',
        title: t('auth.signed_out_reload_title'),
        description: t('auth.signed_out_reload_description'),
        color: 'warning',
        duration: 0,
        actions: [expect.objectContaining({
          label: t('error.part_lost.reload'),
          onClick: expect.any(Function),
        })],
      }))

      toastAdd.mock.calls[0]![0].actions[0].onClick()
      expect(reload.mock.calls).toEqual([[{ force: true }]])
    })

    it('takes the reload offer back once a later end of the session gets through', async () => {
      signedInSession.value = true
      const change = await install()
      await change(SIGNED_IN)
      clearSession.mockRejectedValueOnce(new TypeError('Failed to fetch'))
      await change(SESSION_GONE)
      expect(toastAdd.mock.calls.map(([toast]) => toast.id)).toEqual(['auth:signed-out-reload'])
      toastRemove.mockClear()

      await change(SESSION_GONE)

      expect(toastRemove).toHaveBeenCalledExactlyOnceWith('auth:signed-out-reload')
    })

    it('takes the reload offer back when the shopper turns out to be signed in again', async () => {
      signedInSession.value = true
      const change = await install()
      await change(SIGNED_IN)
      clearSession.mockRejectedValueOnce(new TypeError('Failed to fetch'))
      await change(SESSION_GONE)
      toastRemove.mockClear()

      await change(SIGNED_IN)

      expect(toastRemove).toHaveBeenCalledExactlyOnceWith('auth:signed-out-reload')
    })

    it('tells a guest nothing when their own refusal cannot clear a session', async () => {
      const change = await install()
      clearSession.mockRejectedValueOnce(new TypeError('Failed to fetch'))

      await change(SESSION_GONE)

      expect(clearSession).toHaveBeenCalledTimes(1)
      expect(toastAdd).not.toHaveBeenCalled()
    })

    it('handles the end of a second shopper while navigation is still running for the first', async () => {
      const auth = useAuthStore()
      signedInSession.value = true
      const change = await install()
      await change(SIGNED_IN)
      moveShopperToMock.mockClear()

      let finishFirstNavigation!: () => void
      moveShopperToMock.mockImplementationOnce(() => new Promise<void>((resolve) => {
        finishFirstNavigation = resolve
      }))

      const firstSignOut = change(SESSION_GONE, true)
      await vi.waitFor(() => expect(moveShopperToMock).toHaveBeenCalledTimes(1))

      // A second shopper's state is present and their session ends while the
      // first sign-out's navigation has not settled yet.
      auth.sessions = [makeAllAuthSession({ id: 9 })]
      await change(SESSION_GONE, true)

      expect(clearSession).toHaveBeenCalledTimes(2)
      expect(auth.sessions).toEqual([])
      expect(moveShopperToMock).toHaveBeenCalledTimes(2)

      finishFirstNavigation()
      await firstSignOut
    })

    it.each([
      ['forgets the conversation with the assistant', true, SESSION_GONE, [], ''],
      // A guest's own 401 (a password reset answers one) signs nobody out.
      ['keeps a guest\'s conversation with the assistant', false, SIGNED_OUT, [{ id: 'm1', role: 'user', text: 'γεια' }], 'c1'],
    ])('%s', async (_name, signedIn, answer, messages, conversation) => {
      useState('shop-chat-messages').value = [{ id: 'm1', role: 'user', text: 'γεια' }]
      useState('shop-chat-conversation').value = 'c1'
      signedInSession.value = signedIn
      const change = await install()

      await change(answer, true)

      expect(clearSession).toHaveBeenCalledTimes(1)
      expect(useState('shop-chat-messages').value).toEqual(messages)
      expect(useState('shop-chat-conversation').value).toBe(conversation)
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
      moveShopperToMock.mockClear()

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
  // session from an allauth answer, with no sign-out event of its own: all it
  // holds in memory is the previous shopper's, so the page is loaded anew.
  describe('when the session turns into another user', () => {
    it('loads the page anew, once', async () => {
      sessionUser.value = { id: 7 }
      await nextTick()

      sessionUser.value = { id: 8 }
      await flushPromises()

      expect(reload.mock.calls).toEqual([[{ force: true }]])
    })

    it('loads it anew when an allauth answer brings the other session', async () => {
      sessionUser.value = { id: 1 }
      signedInSession.value = true
      await nextTick()
      fetchSession.mockImplementationOnce(() => {
        sessionUser.value = { id: 2 }
        return Promise.resolve()
      })

      await useNuxtApp().callHook('auth:change', { detail: { ...SIGNED_IN, data: { ...SIGNED_IN.data, user: { id: 2, email: 'other@example.com' } } } as never })
      await flushPromises()

      expect(reload.mock.calls).toEqual([[{ force: true }]])
    })

    it.each([
      ['a guest signing in', null, { id: 7 }],
      ['a shopper signing out', { id: 7 }, null],
      ['the same shopper\'s session read again', { id: 7 }, { id: 7 }],
    ])('does not load the page for %s', async (_case, before, after) => {
      sessionUser.value = before
      await nextTick()

      sessionUser.value = after
      await flushPromises()

      expect(reload).not.toHaveBeenCalled()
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
  })

  // The subscription belongs to the browser, not to a tab, so a reload or a
  // sign-out leaves it where it is unless it is taken back.
  describe('this browser\'s push subscription', () => {
    /** What Django lists for the session that asks. */
    let devices: { current: boolean }[] = []
    let asked: number

    beforeEach(() => {
      devices = []
      asked = 0
      registerEndpoint('/api/notification/push/devices', {
        method: 'POST',
        handler: () => {
          asked++
          return devices
        },
      })
    })

    afterEach(() => {
      removeFakePush()
      clearSession.mockImplementation(() => Promise.resolve())
      fetchSession.mockImplementation(() => Promise.resolve())
    })

    /** The answer's session read, which finds the shopper signed in. */
    const signsIn = () => fetchSession.mockImplementation(async () => {
      signedInSession.value = true
    })

    /** Once the page has done what it keeps for when the browser is idle. */
    async function idle() {
      await new Promise<void>(resolve => onNuxtReady(() => resolve()))
      await flushPromises()
    }

    it('is taken back once the page finds nobody signed in', async () => {
      const push = fakePush()
      push.seed()
      const notice = push.showNotice()

      await install()

      await vi.waitFor(() => expect(push.subscription).toBeNull())
      expect(notice.close).toHaveBeenCalledOnce()
    })

    it('waits for a cached page\'s session to be read', async () => {
      sessionReady.value = false
      const push = fakePush()
      push.seed()
      await install()
      await idle()
      expect(push.subscription).not.toBeNull()

      sessionReady.value = true

      await vi.waitFor(() => expect(push.subscription).toBeNull())
    })

    it.each([
      ['somebody is signed in', () => { signedInSession.value = true }],
      ['the session could not be read', () => { sessionError.value = new Error('unreachable') }],
    ])('stays on a page where %s', async (_case, arrange) => {
      arrange()
      const push = fakePush()
      const held = push.seed()

      await install()
      await idle()

      expect(push.subscription).toBe(held)
    })

    it('is taken back while the session is still being ended', async () => {
      signedInSession.value = true
      clearSession.mockImplementation(() => new Promise(() => {}))
      const push = fakePush()
      push.seed()
      const change = await install()

      void change(SESSION_GONE, true)

      await vi.waitFor(() => expect(push.subscription).toBeNull())
    })

    it('forgets the devices a read brought back while the session was ending', async () => {
      signedInSession.value = true
      const devicesRead = useState<object[] | null>(PUSH_STATE.devices, () => null)
      clearSession.mockImplementation(async () => {
        devicesRead.value = [{ id: 1 }]
      })
      const change = await install()
      devicesRead.value = [{ id: 1 }]

      await change(SESSION_GONE, true)

      expect(devicesRead.value).toBeNull()
    })

    it.each([
      ['the shopper signed out', true],
      ['the server ended the session', false],
    ])('is taken back when %s', async (_case, explicit) => {
      signedInSession.value = true
      const push = fakePush()
      const change = await install()
      await change(SIGNED_IN)
      push.seed()

      await change(SESSION_GONE, explicit)
      await flushPromises()

      expect(push.subscription).toBeNull()
    })

    it('does not outlast a sign-in that Django does not hold it for', async () => {
      signsIn()
      const push = fakePush()
      const change = await install()
      await idle()
      push.seed()

      await change(SIGNED_IN)

      expect(asked).toBe(1)
      expect(push.subscription).toBeNull()
    })

    it('stays when Django says it is the signed-in session\'s', async () => {
      signsIn()
      const push = fakePush()
      devices = [{ current: true }]
      const change = await install()
      await idle()
      const held = push.seed()

      await change(SIGNED_IN)

      expect(push.subscription).toBe(held)
    })

    it('is taken back before the page loads anew for another account', async () => {
      signedInSession.value = true
      const push = fakePush()
      push.seed()
      let heldAtReload: unknown
      reload.mockImplementation(() => {
        heldAtReload = push.subscription
      })
      sessionUser.value = { id: 7 }
      await nextTick()

      sessionUser.value = { id: 8 }

      await vi.waitFor(() => expect(reload).toHaveBeenCalled())
      expect(heldAtReload).toBeNull()
    })
  })

  describe('on reauthentication', () => {
    // The page's path: its query stays behind (`returnTarget`), the
    // settings page marking none of it view state.
    it('sends the visitor to the reauthentication flow with the current page as next', async () => {
      const change = await install()
      await change(SIGNED_IN)
      await visit('/account/settings?section=email')
      moveShopperToMock.mockClear()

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
      moveShopperToMock.mockClear()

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
      moveShopperToMock.mockClear()

      await change(SIGNED_IN)

      expect(navigatedTo().fullPath).toBe(expected)
    })
  })
})
