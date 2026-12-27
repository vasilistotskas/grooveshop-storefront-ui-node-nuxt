import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import type { FetchResponse } from 'ofetch'
import {
  SYNTHETIC_EXPIRED_SESSION,
  callAuthChangeHook,
  endRejectedSession,
  moveShopperTo,
  navigateToPendingFlow,
  onAllAuthResponse,
  onAllAuthResponseError,
  tryAdvanceToPendingFlow,
} from '~/utils/auth'
import { asProxiedError, makePendingFlowResponse } from '~~/test/fixtures/allauth'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The half of `app/utils/auth.ts` that talks to the Nuxt app: it fires
 * the `auth:change` hook every store and the auth plugin listen on, and
 * it navigates. The pure half is `test/unit/app/utils/auth.spec.ts`.
 *
 * `callHook` is spied (and answered) rather than letting the real
 * listeners run, because what these helpers own is WHICH payload reaches
 * the pipeline — what the listeners do with it is the auth plugin's.
 */
const { navigateToMock, session } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { navigateToMock: vi.fn(), session: { loggedIn: ref(false) } }
})
mockNuxtImport('useUserSession', original => () => ({ ...original(), loggedIn: session.loggedIn }))
mockNuxtImport('navigateTo', () => navigateToMock)

const response = (status: number, data: unknown) =>
  ({ status, _data: data }) as unknown as FetchResponse<any>

let callHook: ReturnType<typeof vi.spyOn>

beforeEach(async () => {
  session.loggedIn.value = false
  // A store with customer accounts: every page under /account names its gate (`customer-accounts-enabled`).
  setTenant()
  callHook = vi.spyOn(useNuxtApp(), 'callHook').mockResolvedValue(undefined as never)
  await useRouter().push('/')
})

describe('onAllAuthResponse', () => {
  it('forwards a response that carries auth state', async () => {
    const body = { status: 200, meta: { is_authenticated: true }, data: { user: { id: 1 } } }

    await onAllAuthResponse(response(200, body), { explicit: true })

    expect(callHook).toHaveBeenCalledWith('auth:change', { detail: body, explicit: true })
  })

  it.each([
    // The TOTP setup endpoint answers `meta: { secret, totp_svg }`; read
    // as auth state it would say "not authenticated" and log the user out.
    ['a 200 whose meta is not auth state', response(200, { status: 200, meta: { secret: 's' }, data: {} })],
    ['a non-200 response', response(401, { status: 401, meta: { is_authenticated: false }, data: {} })],
    ['a response with no body', response(200, undefined)],
  ])('ignores %s', async (_case, res) => {
    await onAllAuthResponse(res)

    expect(callHook).not.toHaveBeenCalledWith('auth:change', expect.anything())
  })
})

describe('moveShopperTo', () => {
  // As the checkout's guard waits for the cart, and finds the sign-in ended.
  it('moves the shopper though a page\'s guard is waiting', async () => {
    const router = useRouter()
    const asked = Promise.withResolvers<true>()
    const gone = Promise.withResolvers<undefined>()
    const remove = router.beforeEach((to) => {
      if (to.path !== '/contact') return
      asked.resolve(true)
      return gone.promise
    })
    const nuxtApp = useNuxtApp()
    try {
      const entering = router.push('/contact')
      await asked.promise
      nuxtApp._processingMiddleware = true

      await moveShopperTo('/search?query=x')
      gone.resolve(undefined)
      await entering

      expect(router.currentRoute.value.fullPath).toBe('/search?query=x')
      expect(navigateToMock).not.toHaveBeenCalled()
    }
    finally {
      delete nuxtApp._processingMiddleware
      remove()
    }
  })
})

describe('endRejectedSession', () => {
  const refused = (status: number) => Object.assign(new Error('refused'), { status })
  const endings = () => callHook.mock.calls.filter(([name]: unknown[]) => name === 'auth:change')

  beforeEach(() => {
    session.loggedIn.value = true
  })

  it('ends the sign-in once, however many calls find out that Django takes it no more', async () => {
    await expect(Promise.all([endRejectedSession(refused(401)), endRejectedSession(refused(401))])).resolves.toEqual([true, true])
    expect(endings()).toEqual([['auth:change', { detail: SYNTHETIC_EXPIRED_SESSION }]])

    // A later sign-in may end the same way.
    await endRejectedSession(refused(401))
    expect(endings()).toHaveLength(2)
  })

  it.each([
    ['a 403: Django knows the shopper', true, refused(403)],
    ['a 502', true, refused(502)],
    ['no answer', true, new TypeError('Failed to fetch')],
    ['a guest', false, refused(401)],
  ])('leaves the session as it is for %s', async (_case, loggedIn, error) => {
    session.loggedIn.value = loggedIn

    await expect(endRejectedSession(error)).resolves.toBe(false)
    expect(endings()).toEqual([])
  })
})

/** Every way the app hears that nobody is signed in goes through one gate, so the shopper is told once. */
describe('a sign-in that ends', () => {
  const told = () => callHook.mock.calls.filter(([name]: unknown[]) => name === 'auth:change')
  const GONE = { status: 410, meta: { is_authenticated: false }, data: { flows: [] } }
  const NOBODY = { status: 401, meta: { is_authenticated: false }, data: { flows: [{ id: 'login' }] } }
  const answers = {
    'allauth\'s 410': () => onAllAuthResponseError(response(410, { status: 410, data: GONE })),
    'a 410 that lost its payload': () => onAllAuthResponseError(response(410, { status: 410 })),
    'the answer to a sign-out': () => onAllAuthResponseError(response(401, { status: 401, data: NOBODY }), { explicit: true }),
    'a refused token': () => endRejectedSession(Object.assign(new Error('refused'), { status: 401 })),
    'another tab\'s sign-out': () => callAuthChangeHook(SYNTHETIC_EXPIRED_SESSION),
  }

  beforeEach(() => {
    session.loggedIn.value = true
  })

  it.each(Object.entries(answers))('is told once when %s comes first and the others while it ends', async (_first, first) => {
    const ended = Promise.withResolvers<undefined>()
    callHook.mockReturnValue(ended.promise as never)

    const calls = [first, ...Object.values(answers)].map(answer => answer())
    ended.resolve(undefined)
    await Promise.all(calls)

    expect(told()).toHaveLength(1)

    // A later one, of the next sign-in, is told again.
    await first()
    expect(told()).toHaveLength(2)
  })

  /** Another shopper's session takes the tab (`app/plugins/auth.ts` moves the turn as the first is cleared and as the next comes). */
  function nextSignIn() {
    useState(SHOPPER_TURN_STATE, () => 0).value += 2
  }

  it('is told of each sign-in, though the page still moves for the one before', async () => {
    const [first, second] = [Promise.withResolvers<undefined>(), Promise.withResolvers<undefined>()]
    callHook.mockReturnValueOnce(first.promise as never).mockReturnValueOnce(second.promise as never)
    const [gone, refused] = [answers['allauth\'s 410'], answers['a refused token']]

    const anna = gone()
    nextSignIn()
    const basil = [refused(), gone()]
    expect(told()).toHaveLength(2)

    // The end of the first clears nothing of the second, which is still told once.
    first.resolve(undefined)
    await anna
    basil.push(refused())
    second.resolve(undefined)
    await Promise.all(basil)
    expect(told()).toHaveLength(2)
  })

  it('is waited for by a refusal that comes once the shopper is out', async () => {
    const ended = Promise.withResolvers<undefined>()
    callHook.mockReturnValueOnce(ended.promise as never)
    const ending = answers['allauth\'s 410']()
    session.loggedIn.value = false
    useState(SHOPPER_TURN_STATE, () => 0).value++

    const late = answers['a refused token']()
    ended.resolve(undefined)

    await expect(late).resolves.toBe(true)
    await ending
    expect(told()).toHaveLength(1)
  })

  it.each([
    ['a step of a sign-in under way', { ...NOBODY, data: { flows: [{ id: 'mfa_authenticate', is_pending: true }] } }],
    ['a confirmation asked for', { status: 401, meta: { is_authenticated: true }, data: { flows: [{ id: 'reauthenticate' }] } }],
  ])('holds back nothing else: %s', async (_what, answer) => {
    const ended = Promise.withResolvers<undefined>()
    callHook.mockReturnValueOnce(ended.promise as never)

    const ending = answers['allauth\'s 410']()
    await onAllAuthResponseError(response(401, { status: 401, data: answer }))

    expect(told().at(-1)).toEqual(['auth:change', { detail: answer }])
    ended.resolve(undefined)
    await ending
  })
})

describe('onAllAuthResponseError', () => {
  it.each([401, 410])('forwards the allauth payload of a %i', async (status) => {
    const payload = { status, meta: { is_authenticated: false }, data: { flows: [] } }

    await onAllAuthResponseError(response(status, { status: status, data: payload }))

    expect(callHook).toHaveBeenCalledWith('auth:change', { detail: payload })
  })

  it('turns a 410 that lost its payload into the synthetic expiry', async () => {
    // The production error handler strips thrown-route bodies; a 410 is
    // unambiguous without one, and a silent mid-page expiry left stores
    // stale and the shopper on a page that 401s.
    await onAllAuthResponseError(response(410, { status: 410 }), { explicit: false })

    expect(callHook).toHaveBeenCalledWith('auth:change', { detail: SYNTHETIC_EXPIRED_SESSION, explicit: false })
  })

  it.each([
    // The deliberate "not signed in" throw of an anonymous flow: firing
    // LOGGED_OUT there would toast every anonymous visitor.
    ['a 401 without a payload', response(401, { status: 401 })],
    ['a status that says nothing about the session', response(403, { status: 403, data: { status: 403 } })],
    ['an error with no body', response(410, undefined)],
  ])('stays silent for %s', async (_case, res) => {
    await onAllAuthResponseError(res)

    expect(callHook).not.toHaveBeenCalledWith('auth:change', expect.anything())
  })
})

describe('navigateToPendingFlow', () => {
  it('goes to the pending flow\'s page, carrying a safe `next`', async () => {
    await useRouter().push('/account/login?next=/account/orders')

    await navigateToPendingFlow(makePendingFlowResponse('verify_email'))

    expect(navigateToMock).toHaveBeenCalledWith(`${useLocalePath()('account-verify-email')}?next=%2Faccount%2Forders`)
  })

  it('drops a `next` that would leave the site', async () => {
    await useRouter().push('/account/login?next=//evil.test')

    await navigateToPendingFlow(makePendingFlowResponse('verify_email'))

    expect(navigateToMock).toHaveBeenCalledWith(useLocalePath()('account-verify-email'))
  })

  it('stays put on a pending flow it has no page for', async () => {
    await expect(navigateToPendingFlow(makePendingFlowResponse('a_flow_from_a_later_release' as never))).resolves.toBeUndefined()

    expect(navigateToMock).not.toHaveBeenCalled()
  })

  it('stays put without a pending flow', async () => {
    await navigateToPendingFlow({ status: 401, meta: { is_authenticated: false }, data: { flows: [] } } as never)

    expect(navigateToMock).not.toHaveBeenCalled()
  })
})

describe('tryAdvanceToPendingFlow', () => {
  it('advances to a pending flow on a different route, keeping a safe `next`', async () => {
    await useRouter().push('/account/login?next=/cart')

    expect(await tryAdvanceToPendingFlow(asProxiedError(makePendingFlowResponse('login_by_code')))).toBe(true)
    expect(navigateToMock).toHaveBeenCalledWith({
      path: useLocalePath()('account-login-code-confirm'),
      query: { next: '/cart' },
    })
  })

  it('drops a `next` that would leave the site', async () => {
    await useRouter().push('/account/login?next=https://evil.test')

    await tryAdvanceToPendingFlow(asProxiedError(makePendingFlowResponse('login_by_code')))

    expect(navigateToMock).toHaveBeenCalledWith({ path: useLocalePath()('account-login-code-confirm'), query: undefined })
  })

  it('does NOT advance when the pending flow maps back to the submitting form (wrong-code retry)', async () => {
    const webauthn = useLocalePath()('account-2fa-authenticate-webauthn')

    const advanced = await tryAdvanceToPendingFlow(asProxiedError(makePendingFlowResponse('mfa_authenticate', { types: ['webauthn'] })), { fromPath: webauthn })

    expect(advanced).toBe(false)
    expect(navigateToMock).not.toHaveBeenCalled()
  })

  it('treats it as an advance, without navigating again, when the auth:change hook already landed on the flow page', async () => {
    // ofetch awaits onResponseError before rejecting, so by the time a
    // form's catch runs the global hook has often navigated already.
    const webauthn = useLocalePath()('account-2fa-authenticate-webauthn')
    await useRouter().push(webauthn)

    const advanced = await tryAdvanceToPendingFlow(asProxiedError(makePendingFlowResponse('mfa_authenticate', { types: ['webauthn'] })), { fromPath: useLocalePath()('account-login') })

    expect(advanced).toBe(true)
    expect(navigateToMock).not.toHaveBeenCalled()
  })

  it('does not advance for an error that is not a pending flow', async () => {
    expect(await tryAdvanceToPendingFlow(new Error('boom'))).toBe(false)
    expect(navigateToMock).not.toHaveBeenCalled()
  })
})
