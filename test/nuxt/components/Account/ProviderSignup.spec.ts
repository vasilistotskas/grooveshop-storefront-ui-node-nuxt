import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import ProviderSignup from '~/components/Account/ProviderSignup.vue'
import WebsideProviderSignup from '~/components/variants/webside/Account/ProviderSignup.vue'
import { asProxiedError, makeBadResponse } from '~~/test/fixtures/allauth'
import refusalSource from '~/components/MarketingOptOut.vue?raw'
import { checkboxLabelled } from '~~/test/helpers/checkbox'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { trees } from '~~/test/helpers/trees'
import { fillBeforeHydration } from '~~/test/helpers/hydration'

const REFUSAL = componentTexts(refusalSource, 'MarketingOptOut.vue').t('refuse')

/**
 * The last step of signing up through a social provider: the email the
 * account will use (`useProviderSignup`, shared by both trees). Mocked at
 * `useAllAuthAuthentication`; where the shopper goes afterwards is the
 * auth plugin's `auth:change` chain.
 */
const { providerSignup, toastAdd } = vi.hoisted(() => ({
  providerSignup: vi.fn((_body: unknown) => Promise.resolve({ status: 200 })),
  toastAdd: vi.fn(),
}))
mockNuxtImport('useAllAuthAuthentication', () => () => ({ providerSignup }))
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))

beforeEach(() => {
  clearNuxtState(MARKETING_OPT_OUT_STATE)
  providerSignup.mockResolvedValue({ status: 200 })
})

const termsBox = (wrapper: VueWrapper) => checkboxLabelled(wrapper, 'Αποδέχομαι')!

async function submit(wrapper: VueWrapper, email: string, { acceptTerms = true } = {}) {
  await wrapper.find('input[type="email"]').setValue(email)
  if (acceptTerms) await termsBox(wrapper).trigger('click')
  await wrapper.find('form').trigger('submit')
  await flushPromises()
}

describe.each(trees(ProviderSignup, WebsideProviderSignup))('$tree Account/ProviderSignup', ({ C }) => {
  const mountForm = () => mountSuspended(C, { route: false })

  // Both trees ask for the terms before an account is made through a provider,
  // as the email sign-up does.
  // The server's page takes input before its scripts run.
  it('keeps what was typed before the page was ready', async () => {
    const values = { email: 'early@example.com' }

    expect(await fillBeforeHydration(C, values)).toEqual(values)
  })

  it('holds the submit button until the terms are accepted', async () => {
    const wrapper = await mountForm()
    const submitButton = () => wrapper.find('button[type="submit"]')

    expect(submitButton().attributes('disabled')).toBeDefined()

    await termsBox(wrapper).trigger('click')

    expect(submitButton().attributes('disabled')).toBeUndefined()
  })

  it('sends the refusal of marketing email with the sign-up', async () => {
    const wrapper = await mountForm()
    const box = checkboxLabelled(wrapper, REFUSAL)!
    expect(box.attributes('aria-checked')).toBe('false')

    await box.trigger('click')
    await submit(wrapper, 'new@example.com')

    expect(providerSignup).toHaveBeenCalledExactlyOnceWith({ email: 'new@example.com', marketing_opt_out: true })
  })

  it('starts ticked for a shopper who refused before choosing the provider, and can be taken back', async () => {
    document.cookie = 'marketing-opt-out=refused; path=/'
    const wrapper = await mountForm()
    document.cookie = 'marketing-opt-out=; path=/; max-age=0'
    const box = checkboxLabelled(wrapper, REFUSAL)!
    expect(box.attributes('aria-checked')).toBe('true')

    await box.trigger('click')
    await submit(wrapper, 'new@example.com')

    expect(providerSignup).toHaveBeenCalledExactlyOnceWith({ email: 'new@example.com', marketing_opt_out: false })
  })

  it('makes no account without the terms, even when the form is submitted past the disabled button', async () => {
    const wrapper = await mountForm()

    await submit(wrapper, 'new@example.com', { acceptTerms: false })

    expect(providerSignup).not.toHaveBeenCalled()
    expect(wrapper.emitted('providerSignup')).toBeUndefined()
  })

  it('gives allauth the email, says the account is made and tells its parent', async () => {
    const wrapper = await mountForm()

    await submit(wrapper, 'new@example.com')

    expect(providerSignup).toHaveBeenCalledExactlyOnceWith({ email: 'new@example.com', marketing_opt_out: false })
    expect(toastAdd).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ color: 'success' }))
    expect(wrapper.emitted('providerSignup')).toHaveLength(1)
    // Kept to start again with, should the step this opens end.
    expect(useAuthAddress().value).toBe('new@example.com')
    useAuthAddress().value = ''
  })

  it('refuses an address that is not an email without asking allauth', async () => {
    const wrapper = await mountForm()

    await submit(wrapper, 'not-an-email')

    expect(providerSignup).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain(useNuxtApp().$i18n.t('validation.email.valid'))
  })

  it('says what allauth refused and does not report the account as made', async () => {
    providerSignup.mockRejectedValue(asProxiedError(makeBadResponse({ code: 'email_taken', param: 'email', message: 'Υπάρχει ήδη χρήστης με αυτή τη διεύθυνση email.' })))
    const wrapper = await mountForm()

    await submit(wrapper, 'taken@example.com')

    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'error' }))
    expect(toastAdd).not.toHaveBeenCalledWith(expect.objectContaining({ color: 'success' }))
    expect(wrapper.emitted('providerSignup')).toBeUndefined()
  })
})
