import { beforeEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import type { Component } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import SignupForm from '~/components/Account/Signup/Form.vue'
import PasskeyForm from '~/components/Account/Signup/PasskeyForm.vue'
import WebsideSignupForm from '~/components/variants/webside/Account/Signup/Form.vue'
import WebsidePasskeyForm from '~/components/variants/webside/Account/Signup/PasskeyForm.vue'
import refusalSource from '~/components/MarketingOptOut.vue?raw'
import { checkboxLabelled } from '~~/test/helpers/checkbox'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The refusal of marketing email is one choice for the sign-up forms of a
 * visit: a shopper who changes the way they sign up finds it as they left it.
 * What each form sends, and the cookie a provider's sign-up needs, are in the
 * forms' own specs.
 */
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
