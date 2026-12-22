import { afterEach, describe, it, expect, beforeEach, vi } from 'vitest'
import { ref } from 'vue'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import SignupForm from '~/components/Account/Signup/Form.vue'
import WebsideSignupForm from '~/components/variants/webside/Account/Signup/Form.vue'
import refusalSource from '~/components/MarketingOptOut.vue?raw'
import { checkboxLabelled } from '~~/test/helpers/checkbox'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { trees } from '~~/test/helpers/trees'
import { failWith } from '~~/test/helpers/api'
import { setTenant } from '~~/test/helpers/tenant'
import { asProxiedError, makeAllAuthConfig, makeBadResponse, makePendingFlowResponse } from '~~/test/fixtures/allauth'
import { newsletterConsentText } from '~~/shared/i18n/newsletterConsent'

const REFUSAL = componentTexts(refusalSource, 'MarketingOptOut.vue').t('refuse')

/**
 * The email + password sign-up. Mocked at `useAllAuthAuthentication`;
 * the pending-flow hand-off and error toasts are the app's real utils,
 * the auth store is the app's own.
 *
 * The two trees ask allauth the same things. The webside copy takes the
 * password twice and holds the social block as placeholders while the
 * config loads; the default takes it once (the field reveals what was
 * typed), offers a passkey where allauth supports one, the newsletter
 * where the store can take it, and only the providers that can sign
 * anyone in.
 *
 * With mandatory email verification allauth creates the account and
 * answers 401 with `verify_email` pending — the next step, not a failure.
 */
const { signup, navigateToMock, toastAdd, newsletter } = vi.hoisted(() => ({
  signup: vi.fn((_body: { email: string, password: string, marketing_opt_out: boolean }) => Promise.resolve({ status: 200 })),
  navigateToMock: vi.fn(),
  toastAdd: vi.fn(),
  newsletter: { available: false },
}))
mockNuxtImport('useAllAuthAuthentication', () => () => ({ signup }))
mockNuxtImport('navigateTo', () => navigateToMock)
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))
// The newsletter availability (`useNewsletterAvailability`): the feature
// on (the default tenant), the store's answer per test.
mockNuxtImport('useApi', () => () => Promise.resolve({ data: ref({ available: newsletter.available }) }))

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const NEWSLETTER_URL = '/api/subscriptions/newsletter'

const VERIFY_EMAIL_PENDING = asProxiedError(makePendingFlowResponse('verify_email'))

/** allauth's 400 for an address that already has an account (no translation: its message is shown). */
const EMAIL_TAKEN = asProxiedError(makeBadResponse({ code: 'email_taken', param: 'email', message: 'Υπάρχει ήδη χρήστης με αυτή τη διεύθυνση email.' }))

const TOO_COMMON = asProxiedError(makeBadResponse({ code: 'password_too_common', param: 'password', message: 'This password is too common.' }))

/** allauth's `/config` data with one social provider, as the auth store holds it. */
const CONFIG_WITH_GOOGLE = makeAllAuthConfig().data

/** A provider row the store has no credentials for: allauth still lists it. */
const CONFIG_WITH_UNUSABLE_GOOGLE = makeAllAuthConfig({
  socialaccount: { providers: [{ id: 'google', name: 'Google', flows: ['provider_redirect', 'provider_token'], client_id: '' }] },
}).data

/** Each tree's own validation copy (el); the default words it with the app-wide messages. */
const COPY = {
  webside: {
    invalidEmail: () => 'Το email πρέπει να είναι έγκυρη διεύθυνση email',
    tooShort: () => 'Ο κωδικός πρόσβασης πρέπει να αποτελείται από τουλάχιστον 8 χαρακτήρες',
  },
  default: {
    invalidEmail: () => useNuxtApp().$i18n.t('validation.email.valid'),
    tooShort: () => useNuxtApp().$i18n.t('validation.min', { min: 8 }),
  },
}
const WEBSIDE_MISMATCH = 'Η επιβεβαίωση κωδικού πρόσβασης πρέπει να ταιριάζει με τον κωδικό πρόσβασης'
const WEBSIDE_SOCIAL_TITLE = 'Ή εγγράψου μέσω ενός τρίτου παρόχου'
const PASSKEY_LABEL = 'Εγγραφή με passkey'

const SIGNUP_PAGE = () => useLocalePath()('account-signup')

beforeEach(() => {
  setTenant()
  clearNuxtState(MARKETING_OPT_OUT_STATE)
  signup.mockResolvedValue({ status: 200 })
  newsletter.available = false
  const auth = useAuthStore()
  auth.config = undefined
  auth.status.config = 'idle'
})

interface Entry {
  email?: string
  password?: string
  confirmation?: string
  consent?: boolean
}

/** Fill the form; the confirmation box exists in the webside copy only. */
async function fill(wrapper: VueWrapper, { email = 'new@example.com', password = 'Καλημέρα2024', confirmation = password, consent = true }: Entry = {}) {
  await wrapper.find('input[type="email"]').setValue(email)
  const [first, second] = wrapper.findAll('input[autocomplete="new-password"]')
  await first!.setValue(password)
  await second?.setValue(confirmation)
  if (consent) await termsBox(wrapper).trigger('click')
}

const termsBox = (wrapper: VueWrapper) => checkboxLabelled(wrapper, 'Αποδέχομαι')!

const submitButton = (wrapper: VueWrapper) => wrapper.find('button[type="submit"]')

/**
 * Submit the form. happy-dom does not turn a click on the submit button
 * into a form submission, so the event is fired on the form; the
 * button's own gate is asserted separately.
 */
async function submit(wrapper: VueWrapper) {
  await wrapper.find('form').trigger('submit')
  await flushPromises()
}

const ProviderListStub = { name: 'ProviderListStub', template: '<div data-testid="providers" />' }

describe.each(trees(SignupForm, WebsideSignupForm))('$tree Account/Signup/Form', ({ tree, C, own }) => {
  const mountForm = (route = SIGNUP_PAGE()) => mountSuspended(C, {
    route,
    global: { stubs: { [own('AccountProviderList')]: ProviderListStub } },
  })

  it('creates the account with the email and password typed, and says so', async () => {
    const wrapper = await mountForm()

    await fill(wrapper)
    await submit(wrapper)

    // The confirmation is checked here; allauth never receives it.
    expect(signup).toHaveBeenCalledWith({ email: 'new@example.com', password: 'Καλημέρα2024', marketing_opt_out: false })
    expect(toastAdd).toHaveBeenCalledWith({ title: useNuxtApp().$i18n.t('auth.signup.success'), color: 'success' })
    expect(navigateToMock).not.toHaveBeenCalled()
  })

  // The thank-you page offers an account with the order's email.
  it('starts with the address it is given, and signs up with it', async () => {
    const wrapper = await mountSuspended(C, {
      route: SIGNUP_PAGE(),
      props: { email: 'buyer@example.com' },
      global: { stubs: { [own('AccountProviderList')]: ProviderListStub } },
    })

    expect((wrapper.get('input[type="email"]').element as HTMLInputElement).value).toBe('buyer@example.com')
    for (const input of wrapper.findAll('input[autocomplete="new-password"]')) await input.setValue('Καλημέρα2024')
    await termsBox(wrapper).trigger('click')
    await submit(wrapper)

    expect(signup).toHaveBeenCalledWith({ email: 'buyer@example.com', password: 'Καλημέρα2024', marketing_opt_out: false })
  })

  it.runIf(tree === 'webside')('drops the sign-up page\'s picture and logo when drawn inside another page', async () => {
    const mountAt = (embedded: boolean) => mountSuspended(C, {
      route: SIGNUP_PAGE(),
      props: { embedded },
      global: { stubs: { [own('AccountProviderList')]: ProviderListStub } },
    })

    const logos = (wrapper: VueWrapper) => wrapper.findAll('span.sr-only').filter(span => span.text().startsWith('Λογότυπο')).length

    expect(logos(await mountAt(false))).toBe(1)
    expect(logos(await mountAt(true))).toBe(0)
  })

  it('keeps sign-up closed until the terms are accepted', async () => {
    const wrapper = await mountForm()

    await fill(wrapper, { consent: false })

    expect(submitButton(wrapper).attributes('disabled')).toBeDefined()

    await termsBox(wrapper).trigger('click')
    expect(submitButton(wrapper).attributes('disabled')).toBeUndefined()
  })

  it('moves to email verification when allauth asks for it, keeping `next`', async () => {
    signup.mockRejectedValue(VERIFY_EMAIL_PENDING)
    const wrapper = await mountForm(`${SIGNUP_PAGE()}?next=/checkout`)

    await fill(wrapper)
    await submit(wrapper)

    expect(navigateToMock).toHaveBeenCalledWith({ path: useLocalePath()('account-verify-email'), query: { next: '/checkout' } })
    // The account exists: this is not a failed sign-up.
    expect(toastAdd).not.toHaveBeenCalled()
  })

  it('never carries an off-site `next` into email verification', async () => {
    signup.mockRejectedValue(VERIFY_EMAIL_PENDING)
    const wrapper = await mountForm(`${SIGNUP_PAGE()}?next=https://evil.example`)

    await fill(wrapper)
    await submit(wrapper)

    expect(navigateToMock).toHaveBeenCalledWith({ path: useLocalePath()('account-verify-email'), query: undefined })
  })

  it.each([
    ['an address that already has an account', EMAIL_TAKEN, () => 'Υπάρχει ήδη χρήστης με αυτή τη διεύθυνση email.'],
    ['a password Django finds too common', TOO_COMMON, () => useNuxtApp().$i18n.t('validation.api.password_too_common')],
  ])('reports %s', async (_case, refusal, message) => {
    signup.mockRejectedValue(refusal)
    const wrapper = await mountForm()

    await fill(wrapper)
    await submit(wrapper)

    expect(toastAdd).toHaveBeenCalledWith({ title: message(), color: 'error' })
    expect(toastAdd).not.toHaveBeenCalledWith(expect.objectContaining({ color: 'success' }))
    expect(navigateToMock).not.toHaveBeenCalled()
  })

  it.each<[string, Entry, () => string]>([
    ['an invalid address', { email: 'not-an-email' }, () => COPY[tree].invalidEmail()],
    ['a password under 8 characters', { password: 'Ab1' }, () => COPY[tree].tooShort()],
    ['an all-digit password', { password: '12345678' }, () => useNuxtApp().$i18n.t('validation.password.entirely_numeric')],
  ])('refuses %s without asking allauth', async (_case, entry, message) => {
    const wrapper = await mountForm()

    await fill(wrapper, entry)
    await submit(wrapper)

    expect(signup).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain(message())
  })

  it('shows the button busy, and locked, until allauth answers', async () => {
    let settle!: (value: { status: number }) => void
    signup.mockReturnValue(new Promise((resolve) => {
      settle = resolve
    }))
    const wrapper = await mountForm()

    await fill(wrapper)
    await submit(wrapper)
    expect(submitButton(wrapper).attributes('disabled')).toBeDefined()

    settle({ status: 200 })
    await flushPromises()
    expect(submitButton(wrapper).attributes('disabled')).toBeUndefined()
  })

  it('unlocks the button again after a refusal', async () => {
    signup.mockRejectedValue(EMAIL_TAKEN)
    const wrapper = await mountForm()

    await fill(wrapper)
    await submit(wrapper)

    expect(submitButton(wrapper).attributes('disabled')).toBeUndefined()
  })

  it.runIf(tree === 'webside')('refuses a confirmation that does not match without asking allauth', async () => {
    const wrapper = await mountForm()

    await fill(wrapper, { password: 'Καλημέρα2024', confirmation: 'Καλημέρα2025' })
    await submit(wrapper)

    expect(signup).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain(WEBSIDE_MISMATCH)
  })

  // allauth lists a provider the store has no credentials for; it cannot sign anyone in
  // (`useSocialProviders`), so neither tree draws a block for it.
  it('draws no provider block for a provider the store has no credentials for', async () => {
    const auth = useAuthStore()
    auth.config = CONFIG_WITH_UNUSABLE_GOOGLE
    auth.status.config = 'success'
    const wrapper = await mountForm()

    expect(wrapper.find('[data-testid="providers"]').exists()).toBe(false)
  })

  describe.runIf(tree === 'webside')('social sign-up', () => {
    it('offers it once the allauth config lists a provider', async () => {
      const auth = useAuthStore()
      auth.config = CONFIG_WITH_GOOGLE
      auth.status.config = 'success'
      const wrapper = await mountForm()

      expect(wrapper.text()).toContain(WEBSIDE_SOCIAL_TITLE)
      expect(wrapper.find('[data-testid="providers"]').exists()).toBe(true)
    })

    it('holds it as placeholders while the allauth config is still loading', async () => {
      const auth = useAuthStore()
      auth.config = CONFIG_WITH_GOOGLE
      auth.status.config = 'pending'
      const wrapper = await mountForm()

      expect(wrapper.find('[data-testid="providers"]').exists()).toBe(false)
      expect(wrapper.findAllComponents({ name: 'USkeleton' })).toHaveLength(2)
    })

    it('draws no heading over a provider the store has no credentials for', async () => {
      const auth = useAuthStore()
      auth.config = CONFIG_WITH_UNUSABLE_GOOGLE
      auth.status.config = 'success'
      const wrapper = await mountForm()

      expect(wrapper.text()).not.toContain(WEBSIDE_SOCIAL_TITLE)
    })

    it('offers none without a provider', async () => {
      useAuthStore().status.config = 'success'
      const wrapper = await mountForm()

      expect(wrapper.text()).not.toContain(WEBSIDE_SOCIAL_TITLE)
      expect(wrapper.find('[data-testid="providers"]').exists()).toBe(false)
    })
  })

  describe.runIf(tree === 'default')('the other ways in', () => {
    const passkeyLink = (wrapper: VueWrapper) => wrapper.findAll('a').find(link => link.text() === PASSKEY_LABEL)

    it('offers a passkey where allauth supports one', async () => {
      const auth = useAuthStore()
      auth.config = CONFIG_WITH_GOOGLE
      auth.status.config = 'success'
      const wrapper = await mountForm()

      expect(passkeyLink(wrapper)?.attributes('href')).toBe(useLocalePath()('account-signup-passkey'))
    })

    it('offers no passkey where allauth does not support one', async () => {
      const auth = useAuthStore()
      auth.config = makeAllAuthConfig({ mfa: { supported_types: ['totp', 'recovery_codes'], passkey_login_enabled: false } }).data
      auth.status.config = 'success'
      const wrapper = await mountForm()

      expect(passkeyLink(wrapper)).toBeUndefined()
    })

    it('holds the passkey row as a placeholder while the allauth config is still loading', async () => {
      useAuthStore().status.config = 'pending'
      const wrapper = await mountForm()

      expect(passkeyLink(wrapper)).toBeUndefined()
      expect(wrapper.findAllComponents({ name: 'USkeleton' })).toHaveLength(1)
    })

    it('offers the providers that can sign someone in', async () => {
      const auth = useAuthStore()
      auth.config = CONFIG_WITH_GOOGLE
      auth.status.config = 'success'
      const wrapper = await mountForm()

      expect(wrapper.find('[data-testid="providers"]').exists()).toBe(true)
    })
  })

  describe('the refusal of marketing email', () => {
    const refusalBox = (wrapper: VueWrapper) => checkboxLabelled(wrapper, REFUSAL)!

    it('is offered unticked, before the terms', async () => {
      const wrapper = await mountForm()

      expect(refusalBox(wrapper).attributes('aria-checked')).toBe('false')
      const ids = wrapper.findAll('button[role="checkbox"]').map(box => box.attributes('id'))
      expect(ids).toEqual([refusalBox(wrapper).attributes('id'), termsBox(wrapper).attributes('id')])
    })

    it('goes in the sign-up request itself, beside a ticked newsletter', async () => {
      newsletter.available = true
      const wrapper = await mountForm()

      await fill(wrapper)
      await refusalBox(wrapper).trigger('click')
      await checkboxLabelled(wrapper, newsletterConsentText('el'))!.trigger('click')
      await submit(wrapper)

      expect(signup).toHaveBeenCalledExactlyOnceWith({ email: 'new@example.com', password: 'Καλημέρα2024', marketing_opt_out: true })
      expect(api.callsTo(NEWSLETTER_URL).map(call => call.options?.body))
        .toEqual([{ email: 'new@example.com', consent: true }])
    })

    describe('when the shopper goes on with a provider instead', () => {
      // happy-dom leaves a cookie Nuxt expires (`Max-Age=-1`) behind, empty; a browser drops it.
      const kept = () => document.cookie.match(/(?:^|; )marketing-opt-out=([^;]+)/)?.[1]
      const forget = () => {
        document.cookie = 'marketing-opt-out=; path=/; max-age=0'
      }

      async function leaveForProvider(wrapper: VueWrapper) {
        wrapper.getComponent({ name: 'ProviderListStub' }).vm.$emit('leave')
        await flushPromises()
      }

      beforeEach(() => {
        forget()
        const auth = useAuthStore()
        auth.config = CONFIG_WITH_GOOGLE
        auth.status.config = 'success'
      })
      afterEach(forget)

      it('is kept in this browser, and shown ticked to a shopper who comes back', async () => {
        const wrapper = await mountForm()
        await refusalBox(wrapper).trigger('click')
        expect(kept()).toBeUndefined()

        await leaveForProvider(wrapper)

        expect(kept()).toBe('refused')
        wrapper.unmount()
        // Back from the provider the app starts anew: only the cookie remembers.
        clearNuxtState(MARKETING_OPT_OUT_STATE)
        expect(refusalBox(await mountForm()).attributes('aria-checked')).toBe('true')
      })

      it('keeps nothing without a tick, and drops a refusal taken back', async () => {
        const wrapper = await mountForm()
        await leaveForProvider(wrapper)
        expect(kept()).toBeUndefined()

        await refusalBox(wrapper).trigger('click')
        await leaveForProvider(wrapper)
        await refusalBox(wrapper).trigger('click')
        await leaveForProvider(wrapper)

        expect(kept()).toBeUndefined()
      })
    })
  })

  describe('the newsletter opt-in', () => {
    const newsletterBox = (wrapper: VueWrapper) => checkboxLabelled(wrapper, newsletterConsentText('el'))

    it('is not offered where the store cannot take a subscription', async () => {
      const wrapper = await mountForm()

      expect(newsletterBox(wrapper)).toBeUndefined()
      expect(wrapper.text()).not.toContain(newsletterConsentText('el'))
    })

    it('asks with the consent sentence Django stores, unticked', async () => {
      newsletter.available = true
      const wrapper = await mountForm()

      expect(newsletterBox(wrapper)!.attributes('aria-checked')).toBe('false')
      expect(wrapper.text()).toContain(newsletterConsentText('el'))
    })

    it('subscribes the new address once the account exists', async () => {
      newsletter.available = true
      const wrapper = await mountForm()

      await fill(wrapper)
      await newsletterBox(wrapper)!.trigger('click')
      await submit(wrapper)

      expect(api.callsTo(NEWSLETTER_URL).map(call => call.options?.body))
        .toEqual([{ email: 'new@example.com', consent: true }])
    })

    it('subscribes too when the account waits on its email being confirmed', async () => {
      newsletter.available = true
      signup.mockRejectedValue(VERIFY_EMAIL_PENDING)
      const wrapper = await mountForm()

      await fill(wrapper)
      await newsletterBox(wrapper)!.trigger('click')
      await submit(wrapper)

      expect(api.callsTo(NEWSLETTER_URL)).toHaveLength(1)
      expect(navigateToMock).toHaveBeenCalledWith(expect.objectContaining({ path: useLocalePath()('account-verify-email') }))
    })

    it('does not hold the sign-up back while it is unticked', async () => {
      newsletter.available = true
      const wrapper = await mountForm()

      await termsBox(wrapper).trigger('click')

      expect(submitButton(wrapper).attributes('disabled')).toBeUndefined()
    })

    it('warns, and keeps the account, when the subscription fails', async () => {
      newsletter.available = true
      api.routes({ [NEWSLETTER_URL]: failWith(500) })
      const wrapper = await mountForm()

      await fill(wrapper)
      await newsletterBox(wrapper)!.trigger('click')
      await submit(wrapper)

      expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'warning' }))
      expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'success' }))
    })

    it('subscribes no one who left it unticked', async () => {
      newsletter.available = true
      const wrapper = await mountForm()

      await fill(wrapper)
      await submit(wrapper)

      expect(signup).toHaveBeenCalled()
      expect(api.callsTo(NEWSLETTER_URL)).toHaveLength(0)
    })

    it('never asks for a subscription when the sign-up is refused', async () => {
      newsletter.available = true
      signup.mockRejectedValue(EMAIL_TAKEN)
      const wrapper = await mountForm()

      await fill(wrapper)
      await newsletterBox(wrapper)!.trigger('click')
      await submit(wrapper)

      expect(api.callsTo(NEWSLETTER_URL)).toHaveLength(0)
    })
  })
})
