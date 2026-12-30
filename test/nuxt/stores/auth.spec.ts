import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { setActivePinia, createPinia } from 'pinia'
import { useAuthStore } from '~/stores/auth'
import { makeAllAuthConfig, makeAuthenticator, makeSessionResponse } from '~~/test/fixtures/allauth'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
/**
 * Plain `{ value }` holders, not refs: the setup plugin watches
 * `loggedIn`, and a reactive one would start its own session, account,
 * cart and language chain against these mocks whenever a test signs in.
 * That watcher is inert here on purpose: the plugin's sign-in chain is
 * not what these specs test.
 */
const { session, allauth } = vi.hoisted(() => ({
  session: {
    loggedIn: { value: false },
    ready: { value: true },
    error: { value: null },
    user: { value: null as { id: number } | null },
    clear: vi.fn(() => Promise.resolve()),
    fetch: vi.fn(() => Promise.resolve()),
  },
  allauth: {
    getSession: vi.fn((_token?: string | null) => Promise.resolve<unknown>(undefined)),
    getSessions: vi.fn(() => Promise.resolve<unknown>(undefined)),
    getAuthenticators: vi.fn(() => Promise.resolve<unknown>(undefined)),
  },
}))

mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useUserSession', () => () => session)
mockNuxtImport('useAllAuthAuthentication', () => () => ({ getSession: allauth.getSession }))
mockNuxtImport('useAllAuthSessions', () => () => ({ getSessions: allauth.getSessions }))
mockNuxtImport('useAllAuthAccount', () => () => ({ getAuthenticators: allauth.getAuthenticators }))

const CONFIG = makeAllAuthConfig({
  mfa: { supported_types: ['totp', 'webauthn', 'recovery_codes'], passkey_login_enabled: false },
  usersessions: { track_activity: true },
})

const SESSION = makeSessionResponse({ user: { id: 1 } })

const SESSIONS: GetAllauthAppV1AuthSessionsResponse = {
  status: 200,
  data: [
    { id: 1, is_current: true, user_agent: 'Firefox', ip: '10.0.0.1', created_at: 1_700_000_000 },
    { id: 2, is_current: false, user_agent: 'Safari', ip: '10.0.0.2', created_at: 1_700_000_000 },
  ],
}

const AUTHENTICATORS: GetAllauthAppV1AccountAuthenticatorsResponse = {
  status: 200,
  data: [
    makeAuthenticator('totp'),
    makeAuthenticator('webauthn'),
    makeAuthenticator('recovery_codes'),
  ],
}

describe('useAuthStore', () => {
  let store: ReturnType<typeof useAuthStore>

  beforeEach(() => {
    setActivePinia(createPinia())
    setTenant()
    store = useAuthStore()
    session.loggedIn.value = false
    session.user.value = null
  })

  it('starts with no config, session, sessions or authenticators, and an idle config request', () => {
    expect({
      config: store.config,
      session: store.session,
      sessions: store.sessions,
      authenticators: store.authenticators,
      status: store.status,
      error: store.error,
    }).toEqual({
      config: undefined,
      session: undefined,
      sessions: [],
      authenticators: undefined,
      status: { config: 'idle' },
      error: { config: null },
    })
  })

  describe('getters', () => {
    it.each([
      ['a usable password', SESSION.data, true],
      ['no usable password', { ...SESSION.data, user: { ...SESSION.data.user, has_usable_password: false } }, false],
      ['no session', undefined, false],
    ])('hasCurrentPassword with %s → %s', (_case, session, expected) => {
      store.session = session
      expect(store.hasCurrentPassword).toBe(expected)
    })

    it('otherSessions leaves out the current session', () => {
      store.sessions = SESSIONS.data
      expect(store.otherSessions.map(s => s.id)).toEqual([2])
    })

    it('finds each authenticator by its type', () => {
      store.authenticators = [...AUTHENTICATORS.data].reverse()

      expect(store.totpAuthenticator?.type).toBe('totp')
      expect(store.webauthnAuthenticator?.type).toBe('webauthn')
      expect(store.recoveryCodesAuthenticator?.type).toBe('recovery_codes')
    })

    it('has no authenticator of a type the user has not set up', () => {
      store.authenticators = []

      expect(store.totpAuthenticator).toBeUndefined()
      expect(store.webauthnAuthenticator).toBeUndefined()
      expect(store.recoveryCodesAuthenticator).toBeUndefined()
    })
  })

  describe('setupConfig', () => {
    // Django answers 404 on allauth for a store without customer accounts:
    // there is no config to load, and asking for it on every page would log
    // a refusal per page view.
    it('asks for nothing on a store without customer accounts', async () => {
      setTenantFeatures({ customerAccounts: false })
      api.routes({ '/api/_allauth/app/v1/config': CONFIG })

      await store.setupConfig()

      expect(api.callsTo('/api/_allauth/app/v1/config')).toEqual([])
      expect(store.config).toBeUndefined()
      expect(store.status.config).toBe('idle')
    })

    it('fetches the allauth config and marks it loaded', async () => {
      api.routes({ '/api/_allauth/app/v1/config': CONFIG })

      await store.setupConfig()

      expect(api.callsTo('/api/_allauth/app/v1/config')).toEqual([
        { url: '/api/_allauth/app/v1/config', options: expect.objectContaining({ method: 'GET' }) },
      ])
      expect(store.config).toEqual(CONFIG.data)
      expect(store.status.config).toBe('success')
    })

    it('is pending while the request is in flight', async () => {
      let answer!: (value: GetAllauthAppV1ConfigResponse) => void
      api.routes({
        '/api/_allauth/app/v1/config': () => new Promise((resolve) => {
          answer = resolve
        }),
      })

      const setup = store.setupConfig()
      expect(store.status.config).toBe('pending')

      answer(CONFIG)
      await setup
      expect(store.status.config).toBe('success')
    })

    it('records an empty answer as a failure, not pending for ever', async () => {
      // Login and Signup spin while the config is pending: an answer
      // with no body has to end that state.
      api.routes({ '/api/_allauth/app/v1/config': undefined })

      await store.setupConfig()

      expect(store.status.config).toBe('error')
      expect(store.config).toBeUndefined()
    })

    it('records a failed request and drops any previous config', async () => {
      store.config = CONFIG.data
      api.routes({
        '/api/_allauth/app/v1/config': () => {
          throw new Error('Failed to fetch config')
        },
      })

      await store.setupConfig()

      expect(store.config).toBeUndefined()
      expect(store.status.config).toBe('error')
      expect(store.error.config).toEqual(expect.objectContaining({ message: 'Failed to fetch config' }))
    })
  })

  describe.each([
    {
      action: 'setupSession' as const,
      fetcher: allauth.getSession,
      response: SESSION,
      stored: (s: ReturnType<typeof useAuthStore>) => s.session,
      initial: undefined,
    },
    {
      action: 'setupSessions' as const,
      fetcher: allauth.getSessions,
      response: SESSIONS,
      stored: (s: ReturnType<typeof useAuthStore>) => s.sessions,
      initial: [],
    },
    {
      action: 'setupAuthenticators' as const,
      fetcher: allauth.getAuthenticators,
      response: AUTHENTICATORS,
      stored: (s: ReturnType<typeof useAuthStore>) => s.authenticators,
      initial: undefined,
    },
  ])('$action', ({ action, fetcher, response, stored, initial }) => {
    it('does not call allauth for a signed-out visitor', async () => {
      await store[action]()

      expect(fetcher).not.toHaveBeenCalled()
      expect(stored(store)).toEqual(initial)
    })

    it('stores what allauth answers for a signed-in user', async () => {
      session.loggedIn.value = true
      fetcher.mockResolvedValueOnce(response)

      await store[action]()

      expect(stored(store)).toEqual(response.data)
    })

    it('keeps the previous value when allauth answers nothing', async () => {
      session.loggedIn.value = true
      fetcher.mockResolvedValueOnce(response).mockResolvedValueOnce(undefined)

      await store[action]()
      await store[action]()

      expect(stored(store)).toEqual(response.data)
    })

    /**
     * A 401/410 from allauth already fires `auth:change`, which routes
     * through `handleLoggedOut` → `clear()`. A second `clear()` here would
     * fire the setup plugin's `loggedIn` watcher twice and clean the cart
     * twice (the comment in `setupSession`).
     */
    it('swallows a failure without clearing the user session itself', async () => {
      session.loggedIn.value = true
      fetcher.mockRejectedValueOnce(new Error('410 Gone'))

      await expect(store[action]()).resolves.toBeUndefined()

      expect(session.clear).not.toHaveBeenCalled()
      expect(stored(store)).toEqual(initial)
    })

    it('drops an answer asked before a sign-out', async () => {
      session.loggedIn.value = true
      session.user.value = { id: 1 }
      const answer = Promise.withResolvers<unknown>()
      fetcher.mockReturnValueOnce(answer.promise)

      const reading = store[action]()
      session.loggedIn.value = false
      session.user.value = null
      answer.resolve(response)
      await reading

      expect(fetcher).toHaveBeenCalledTimes(1)
      expect(stored(store)).toEqual(initial)
    })
  })

  it('clearAuthState forgets the session, sessions and authenticators but keeps the config', () => {
    store.config = CONFIG.data
    store.session = SESSION.data
    store.sessions = SESSIONS.data
    store.authenticators = AUTHENTICATORS.data

    store.clearAuthState()

    expect(store.session).toBeUndefined()
    expect(store.sessions).toEqual([])
    expect(store.authenticators).toBeUndefined()
    expect(store.config).toEqual(CONFIG.data)
  })
})
