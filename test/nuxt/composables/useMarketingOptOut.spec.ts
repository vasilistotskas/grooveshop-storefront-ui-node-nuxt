import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import type { Component } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import SignupForm from '~/components/Account/Signup/Form.vue'
import PasskeyForm from '~/components/Account/Signup/PasskeyForm.vue'
import WebsideSignupForm from '~/components/variants/webside/Account/Signup/Form.vue'
import WebsidePasskeyForm from '~/components/variants/webside/Account/Signup/PasskeyForm.vue'
import refusalSource from '~/components/MarketingOptOut.vue?raw'
import { checkboxLabelled } from '~~/test/helpers/checkbox'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { dropKeptRefusal, keepRefusalEarlier, keptRefusal } from '~~/test/helpers/marketingOptOut'
import { setTenant } from '~~/test/helpers/tenant'
import { makeAllAuthConfig, makeSocialProvider } from '~~/test/fixtures/allauth'

/**
 * The refusal of marketing email is one choice for the sign-up forms of a
 * visit: a shopper who changes the way they sign up finds it as they left it.
 * What each form sends is in the forms' own specs. A provider's sign-up may
 * have no form at all, so its button keeps the choice in a cookie, on every
 * page that has one; One Tap does too (`setups.spec.ts`).
 */
const { providerRedirect } = vi.hoisted(() => ({ providerRedirect: vi.fn() }))
mockNuxtImport('useAllAuthAuthentication', () => () => ({ providerRedirect }))
mockNuxtImport('useApi', () => () => Promise.resolve({ data: ref({ available: false }) }))

const REFUSAL = componentTexts(refusalSource, 'MarketingOptOut.vue').t('refuse')

describe.each([
  ['default', SignupForm, PasskeyForm],
  ['webside', WebsideSignupForm, WebsidePasskeyForm],
])('useMarketingOptOut on the %s sign-up forms', (_tree, Password, Passkey) => {
  beforeEach(() => {
    setTenant()
    clearNuxtState(MARKETING_OPT_OUT_STATE)
  })

  /** Opens a form, as the link to it does, and leaves it again, its box clicked with `tick`. */
  async function onForm(form: Component, { tick = false } = {}): Promise<string | undefined> {
    const wrapper = await mountSuspended(form, { route: false })
    const box = checkboxLabelled(wrapper, REFUSAL)!
    const shown = box.attributes('aria-checked')
    if (tick) await box.trigger('click')
    wrapper.unmount()
    return shown
  }

  it.each([
    ['password form to the passkey one', Password, Passkey],
    ['passkey form to the password one', Passkey, Password],
  ])('keeps the tick from the %s, and the tick taken back', async (_way, from, to) => {
    expect(await onForm(from, { tick: true })).toBe('false')
    expect(await onForm(to, { tick: true })).toBe('true')
    expect(await onForm(from)).toBe('false')
  })
})

/** The pages as each design draws them (`resolvePage`); ekfyseosfyteias has none of its own. */
describe.each(['demo', 'webside', 'ekfyseosfyteias'])('a sign-in with a provider on %s', (schemaName) => {
  const GOOGLE = makeSocialProvider()

  beforeEach(async () => {
    setTenant({ schemaName })
    clearNuxtState(MARKETING_OPT_OUT_STATE)
    await dropKeptRefusal()
    const auth = useAuthStore()
    auth.config = makeAllAuthConfig({ socialaccount: { providers: [GOOGLE] } }).data
    auth.status.config = 'success'
  })
  afterEach(dropKeptRefusal)

  /** Opens a page and waits for the design's body, which loads on demand. */
  async function open(page: 'login' | 'signup'): Promise<VueWrapper> {
    const wrapper = await mountSuspended(resolvePage(page, schemaName), { route: useLocalePath()(`account-${page}`) })
    await vi.waitFor(() => expect(googleButton(wrapper)).toBeDefined())
    return wrapper
  }

  const googleButton = (wrapper: VueWrapper) =>
    wrapper.findAll('li button').find(button => /Google$/.test(button.attributes('aria-label') ?? button.text()))

  const refusalBox = (wrapper: VueWrapper) => checkboxLabelled(wrapper, REFUSAL)!

  async function goOnWithGoogle(wrapper: VueWrapper) {
    providerRedirect.mockClear()
    await googleButton(wrapper)!.trigger('click')
    await flushPromises()
    expect(providerRedirect).toHaveBeenCalledExactlyOnceWith(GOOGLE)
  }

  it('keeps the tick from the sign-up page, and shows it to a shopper who comes back', async () => {
    const signup = await open('signup')
    await refusalBox(signup).trigger('click')
    expect(keptRefusal()).toBeUndefined()

    await goOnWithGoogle(signup)

    expect(keptRefusal()).toBe('refused')
    signup.unmount()
    // Back from the provider the app starts anew: only the cookie remembers.
    clearNuxtState(MARKETING_OPT_OUT_STATE)
    expect(refusalBox(await open('signup')).attributes('aria-checked')).toBe('true')
  })

  it('keeps the tick of a shopper who went on to the login page', async () => {
    const signup = await open('signup')
    await refusalBox(signup).trigger('click')
    signup.unmount()

    await goOnWithGoogle(await open('login'))

    expect(keptRefusal()).toBe('refused')
  })

  it('keeps nothing without a tick, and drops one taken back', async () => {
    await goOnWithGoogle(await open('login'))
    expect(keptRefusal()).toBeUndefined()

    const signup = await open('signup')
    await goOnWithGoogle(signup)
    expect(keptRefusal()).toBeUndefined()

    await refusalBox(signup).trigger('click')
    await goOnWithGoogle(signup)
    expect(keptRefusal()).toBe('refused')
    await refusalBox(signup).trigger('click')
    await goOnWithGoogle(signup)
    expect(keptRefusal()).toBeUndefined()
  })

  it('leaves a refusal kept earlier alone when no sign-up form was opened since', async () => {
    await keepRefusalEarlier()

    await goOnWithGoogle(await open('login'))

    expect(keptRefusal()).toBe('refused')
  })

  it('keeps nothing for the next person once the first one signed in and out', async () => {
    const signup = await open('signup')
    await refusalBox(signup).trigger('click')
    signup.unmount()
    await goOnWithGoogle(await open('login'))

    // The sign-in's answer drops the cookie, the sign-out the state.
    await dropKeptRefusal()
    clearNuxtState(MARKETING_OPT_OUT_STATE)

    await goOnWithGoogle(await open('login'))
    expect(keptRefusal()).toBeUndefined()
    expect(refusalBox(await open('signup')).attributes('aria-checked')).toBe('false')
  })
})
