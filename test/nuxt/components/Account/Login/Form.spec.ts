import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { MockInstance } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import LoginForm from '~/components/Account/Login/Form.vue'
import WebsideLoginForm from '~/components/variants/webside/Account/Login/Form.vue'
import SignupForm from '~/components/Account/Signup/Form.vue'
import WebsideSignupForm from '~/components/variants/webside/Account/Signup/Form.vue'
import { trees } from '~~/test/helpers/trees'
import type { AllAuthProvider } from '~~/shared/openapi-allauth/types.gen'
import { asProxiedError, makeAllAuthConfig, makeBadResponse, makePendingFlowResponse, makeSessionResponse, makeSocialProvider } from '~~/test/fixtures/allauth'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { fillBeforeHydration } from '~~/test/helpers/hydration'

/**
 * The email + password sign-in. Mocked at `useAllAuthAuthentication`
 * (the allauth boundary); the pending-flow and error handling around it
 * are the app's real utils. The two trees submit identically; only the
 * default exposes `performLogin` for the demo-account card.
 */
const { login, navigateToMock, toastAdd } = vi.hoisted(() => ({
  login: vi.fn(),
  navigateToMock: vi.fn(),
  toastAdd: vi.fn(),
}))
mockNuxtImport('useAllAuthAuthentication', () => () => ({ login }))
mockNuxtImport('navigateTo', () => navigateToMock)
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))

// The flow below navigates between the sign-in and sign-up pages for
// real: those pages are empty here, or vue-router would load their whole
// graph first (the forms are mounted on their own).
const { PageStub } = await vi.hoisted(async () => {
  const { defineComponent } = await import('vue')
  return { PageStub: defineComponent({ render: () => null }) }
})
vi.mock('~/pages/account/login/index.vue', () => ({ default: PageStub }))
vi.mock('~/pages/account/signup/index.vue', () => ({ default: PageStub }))

/** allauth's 401 for a correct password on a two-factor account, as the Nuxt proxy forwards it. */
const MFA_PENDING = asProxiedError(makePendingFlowResponse('mfa_authenticate', { types: ['totp'] }))

/** allauth's 400 for a wrong password. */
const MISMATCH = asProxiedError(makeBadResponse({ code: 'email_password_mismatch', param: 'password', message: 'The email address and/or password you specified are not correct.' }))

const SIGNED_IN = makeSessionResponse()

let refreshCart: MockInstance<ReturnType<typeof useCartStore>['refreshCart']>

beforeEach(() => {
  // A store with customer accounts: every page under /account names its gate (`customer-accounts-enabled`).
  setTenant()
  login.mockResolvedValue(SIGNED_IN)
  refreshCart = vi.spyOn(useCartStore(), 'refreshCart').mockResolvedValue('cart')
  useAuthStore().session = undefined
})

async function fillAndSubmit(wrapper: VueWrapper, email = 'shopper@example.com', password = 'correct horse') {
  await wrapper.find('input[type="email"]').setValue(email)
  await wrapper.find('input[autocomplete="current-password"]').setValue(password)
  await wrapper.find('form').trigger('submit')
  // Without a `next` the form first `router.replace`s one in, a real
  // navigation that outlasts a microtask flush.
  await vi.waitFor(() => expect(login).toHaveBeenCalled())
  await flushPromises()
}

describe.each(trees(LoginForm, WebsideLoginForm))('$tree Account/Login/Form', ({ tree, C, own }) => {
  const mountForm = (route = '/') => mountSuspended(C, { route })

  // From the cart to sign-in, across to sign-up and back: every hop keeps
  // the destination, so signing in or up ends on the cart. The sign-up
  // form is the same design's.
  // The server's page takes input before its scripts run.
  it('keeps what was typed before the page was ready', async () => {
    const values = { email: 'early@example.com', password: 'typed early 1' }

    expect(await fillBeforeHydration(C, values)).toEqual(values)
  })

  it('keeps the shopper\'s destination from sign-in to sign-up and back', async () => {
    const login = await mountForm('/account/login?next=/cart')
    const toSignup = login.get('a[href^="/account/signup"]').attributes('href')!
    expect(toSignup).toBe('/account/signup?next=/cart')

    const signup = tree === 'default'
      ? await mountSuspended(SignupForm, { route: toSignup })
      : await mountSuspended(WebsideSignupForm, { route: toSignup })

    expect(signup.get('a[href^="/account/login"]').attributes('href')).toBe('/account/login?next=/cart')
  })

  // The same guard as every reader of `next`: a destination off the store
  // is dropped, never carried on.
  it('carries no destination off the store to sign-up', async () => {
    const login = await mountForm('/account/login?next=https://evil.example/')

    expect(login.get('a[href^="/account/signup"]').attributes('href')).toBe('/account/signup')
  })

  // allauth lists a provider the store has no credentials for; it cannot sign
  // anyone in (`useSocialProviders`), so neither tree draws a block for it.
  describe('the social providers', () => {
    const mountWithProviders = (providers: AllAuthProvider[]) => {
      const auth = useAuthStore()
      auth.config = makeAllAuthConfig({ socialaccount: { providers } }).data
      auth.status.config = 'success'
      return mountSuspended(C, {
        route: false,
        global: { stubs: { [own('AccountProviderList')]: { template: '<div data-testid="providers" />' } } },
      })
    }

    it('draws the block for a provider that can sign someone in', async () => {
      const wrapper = await mountWithProviders([makeSocialProvider()])

      expect(wrapper.find('[data-testid="providers"]').exists()).toBe(true)
    })

    it('draws no block for a provider the store has no credentials for', async () => {
      const wrapper = await mountWithProviders([makeSocialProvider({ client_id: '' })])

      expect(wrapper.find('[data-testid="providers"]').exists()).toBe(false)
    })
  })

  // "Start again" on a code page that has ended (`AuthStepEnded`) lands here.
  it('fills in the address the shopper gave the step that ended', async () => {
    useAuthAddress().value = 'maria@example.com'
    try {
      const wrapper = await mountForm()

      expect(wrapper.find<HTMLInputElement>('input[type="email"]').element.value).toBe('maria@example.com')
    }
    finally {
      useAuthAddress().value = ''
    }
  })

  it('remembers the address it was signed in with, for the step it starts', async () => {
    const wrapper = await mountForm()

    await fillAndSubmit(wrapper, 'typed@example.com')

    expect(useAuthAddress().value).toBe('typed@example.com')
    useAuthAddress().value = ''
  })

  it('signs in with the credentials typed, stores the session and refreshes the cart', async () => {
    const wrapper = await mountForm()

    await fillAndSubmit(wrapper)

    expect(login).toHaveBeenCalledWith({ email: 'shopper@example.com', password: 'correct horse' })
    expect(useAuthStore().session).toEqual(SIGNED_IN.data)
    expect(refreshCart).toHaveBeenCalledTimes(1)
    expect(navigateToMock).not.toHaveBeenCalled()
  })

  it('remembers the page as `next` before signing in when there is none', async () => {
    const wrapper = await mountForm('/')

    await fillAndSubmit(wrapper)

    expect(useRouter().currentRoute.value.query.next).toBe('/')
  })

  it('keeps the blog page query when adding the sign-in destination', async () => {
    setTenantFeatures({ blog: true })
    const wrapper = await mountForm('/blog?page=2')

    await fillAndSubmit(wrapper)

    expect(useRouter().currentRoute.value.query).toEqual({ page: '2', next: '/blog?page=2' })
  })

  it('hands a two-factor account to its challenge page, keeping `next`', async () => {
    login.mockRejectedValue(MFA_PENDING)
    const wrapper = await mountForm('/?next=/account/orders')

    await fillAndSubmit(wrapper)

    expect(navigateToMock).toHaveBeenCalledWith({
      path: useLocalePath()('account-2fa-authenticate-totp'),
      query: { next: '/account/orders' },
    })
    // A pending second factor is not a failed login.
    expect(toastAdd).not.toHaveBeenCalled()
    expect(refreshCart).toHaveBeenCalledTimes(1)
  })

  it('never carries an off-site `next` into the challenge', async () => {
    login.mockRejectedValue(MFA_PENDING)
    const wrapper = await mountForm('/?next=https://evil.example/steal')

    await fillAndSubmit(wrapper)

    expect(navigateToMock).toHaveBeenCalledWith({
      path: useLocalePath()('account-2fa-authenticate-totp'),
      query: undefined,
    })
  })

  it('reports wrong credentials and stays put', async () => {
    login.mockRejectedValue(MISMATCH)
    const wrapper = await mountForm()

    await fillAndSubmit(wrapper, 'shopper@example.com', 'wrong')

    expect(toastAdd).toHaveBeenCalledWith({
      title: useNuxtApp().$i18n.t('validation.api.email_password_mismatch'),
      color: 'error',
    })
    expect(navigateToMock).not.toHaveBeenCalled()
    expect(useAuthStore().session).toBeUndefined()
  })

  describe('what to do next after a refusal', () => {
    const REFUSED = {
      el: { asks: 'Έκανες εγγραφή και δεν έγραψες τον κωδικό που σου στείλαμε με email;', signUp: 'Νέα εγγραφή', reset: 'Ξέχασα τον κωδικό μου' },
      en: { asks: 'Did you sign up without entering the code we emailed you?', signUp: 'Sign up again', reset: 'I forgot my password' },
    }
    const INVALID_LOGIN = asProxiedError(makeBadResponse({ code: 'invalid_login', message: 'Unable to log in.' }))
    const live = (wrapper: VueWrapper) => wrapper.findAll('[role="status"]').map(region => region.text()).join(' ')
    const link = (wrapper: VueWrapper, text: string) => wrapper.findAll('a').find(a => a.text() === text)

    it.each(['el', 'en'] as const)('asks about a sign-up left halfway, with the ways on (%s)', async (language) => {
      const { setLocale } = useNuxtApp().$i18n
      setTenant({ availableLocales: ['el', 'en'] })
      await setLocale(language)
      try {
        login.mockRejectedValue(MISMATCH)
        const prefix = language === 'en' ? '/en' : ''
        const wrapper = await mountForm(`${prefix}/account/login?next=/cart`)
        expect(live(wrapper)).toBe('')
        expect(wrapper.text()).not.toContain(REFUSED[language].asks)

        await fillAndSubmit(wrapper)

        // A question, then the rest: no full stop after its question mark.
        expect(live(wrapper)).toMatch(new RegExp(`^${REFUSED[language].asks.replace('?', '\\?')} \\p{L}`, 'u'))
        expect(link(wrapper, REFUSED[language].signUp)!.attributes('href')).toBe(`${prefix}/account/signup?next=/cart`)
        expect(link(wrapper, REFUSED[language].reset)!.attributes('href')).toBe(`${prefix}/account/password/reset?next=/cart`)
      }
      finally {
        await setLocale('el')
      }
    })

    it('says the same for every address, one signed up with in this tab included', async () => {
      const shown: string[] = []
      for (const email of ['maria@example.com', 'other@example.com']) {
        useAuthAddress().value = 'maria@example.com'
        login.mockClear()
        login.mockRejectedValue(INVALID_LOGIN)
        const wrapper = await mountForm('/account/login?next=/cart')
        await fillAndSubmit(wrapper, email)
        shown.push(wrapper.text())
        wrapper.unmount()
      }

      expect(shown[0]).toContain(REFUSED.el.asks)
      expect(shown[1]).toBe(shown[0])
      useAuthAddress().value = ''
    })

    it('takes it down while the next try is on its way', async () => {
      login.mockRejectedValueOnce(MISMATCH)
      const wrapper = await mountForm('/account/login?next=/cart')
      await fillAndSubmit(wrapper)
      login.mockReturnValueOnce(new Promise(() => {}))

      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(login).toHaveBeenCalledTimes(2)
      expect(wrapper.text()).not.toContain(REFUSED.el.asks)
    })

    it.each([
      ['too many requests', asProxiedError({ status: 429 as const })],
      ['a second factor', MFA_PENDING],
      ['no answer', new Error('network')],
    ])('says nothing of it for %s', async (_case, error) => {
      login.mockRejectedValue(error)
      const wrapper = await mountForm('/account/login?next=/cart')

      await fillAndSubmit(wrapper)

      expect(wrapper.text()).not.toContain(REFUSED.el.asks)
    })
  })

  it('does not ask allauth without an email and a password', async () => {
    const wrapper = await mountForm()

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(login).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain(useNuxtApp().$i18n.t('validation.required'))
  })

  it('shows the submit button busy until the sign-in settles', async () => {
    let settle!: (value: unknown) => void
    login.mockReturnValue(new Promise((resolve) => {
      settle = resolve
    }))
    const wrapper = await mountForm()
    const submit = () => wrapper.find('button[type="submit"]')

    await fillAndSubmit(wrapper)
    expect(submit().attributes('disabled')).toBeDefined()

    settle(SIGNED_IN)
    await flushPromises()
    expect(submit().attributes('disabled')).toBeUndefined()
  })
})

describe('default Account/Login/Form performLogin', () => {
  it('runs the same sign-in for credentials a caller already has', async () => {
    // The demo-account card drives the form this way, so the pending
    // two-factor flow and the cart refresh are not duplicated there.
    login.mockRejectedValue(MFA_PENDING)
    const wrapper = await mountSuspended(LoginForm, { route: '/' })

    await wrapper.vm.performLogin('demo@grooveshop.space', 'GrooveDemo-2026')

    expect(login).toHaveBeenCalledWith({ email: 'demo@grooveshop.space', password: 'GrooveDemo-2026' })
    expect(navigateToMock).toHaveBeenCalledWith(expect.objectContaining({ path: useLocalePath()('account-2fa-authenticate-totp') }))
  })
})

describe('default Account/Login/Form passkey', () => {
  /** The passkey button's own `<i18n>` copy (el). */
  const PASSKEY_LABEL = 'Σύνδεση με passkey'

  const mountWithConfig = (config: ReturnType<typeof makeAllAuthConfig>['data'] | undefined, status: 'pending' | 'success') => {
    const auth = useAuthStore()
    auth.config = config
    auth.status.config = status
    return mountSuspended(LoginForm, { route: false })
  }

  it('offers a passkey first where allauth signs in by passkey', async () => {
    const wrapper = await mountWithConfig(makeAllAuthConfig().data, 'success')

    expect(wrapper.text()).toContain(PASSKEY_LABEL)
  })

  it('offers no passkey where allauth does not sign in by one', async () => {
    const wrapper = await mountWithConfig(makeAllAuthConfig({ mfa: { supported_types: ['totp'], passkey_login_enabled: false } }).data, 'success')

    expect(wrapper.text()).not.toContain(PASSKEY_LABEL)
  })

  it('holds the passkey row as a placeholder while the allauth config is still loading', async () => {
    const wrapper = await mountWithConfig(undefined, 'pending')

    expect(wrapper.text()).not.toContain(PASSKEY_LABEL)
    expect(wrapper.findAllComponents({ name: 'USkeleton' })).toHaveLength(1)
  })
})
