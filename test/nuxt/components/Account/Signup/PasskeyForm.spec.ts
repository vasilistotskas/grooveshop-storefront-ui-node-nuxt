import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import PasskeyForm from '~/components/Account/Signup/PasskeyForm.vue'
import WebsidePasskeyForm from '~/components/variants/webside/Account/Signup/PasskeyForm.vue'
import refusalSource from '~/components/MarketingOptOut.vue?raw'
import { checkboxLabelled } from '~~/test/helpers/checkbox'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { trees } from '~~/test/helpers/trees'
import { asProxiedError, makePendingFlowResponse } from '~~/test/fixtures/allauth'
import { fillBeforeHydration } from '~~/test/helpers/hydration'

const REFUSAL = componentTexts(refusalSource, 'MarketingOptOut.vue').t('refuse')

/**
 * The first step of a passkey sign-up: the email allauth starts the
 * `mfa_webauthn_signup` flow for. Mocked at `useAllAuthAuthentication`.
 * The two trees share the request (`useSignUpByPasskey`) and move on when
 * allauth answers with the next step pending; the default no longer toasts
 * a "passkey created" it has not created, the webside design still does when
 * the request goes through.
 */
const { signUpByPasskey, toastAdd, navigateToMock } = vi.hoisted(() => ({
  signUpByPasskey: vi.fn((_body: unknown) => Promise.resolve({ status: 200 })),
  toastAdd: vi.fn(),
  navigateToMock: vi.fn(),
}))
mockNuxtImport('useAllAuthAuthentication', () => () => ({ signUpByPasskey }))
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))
mockNuxtImport('navigateTo', () => navigateToMock)

const EMAIL_TAKEN = {
  data: { statusCode: 400, data: { status: 400, errors: [{ code: 'email_taken', param: 'email', message: 'A user is already registered with this email address.' }] } },
}

beforeEach(() => {
  clearNuxtState(MARKETING_OPT_OUT_STATE)
  signUpByPasskey.mockResolvedValue({ status: 200 })
})

async function submit(wrapper: VueWrapper, email: string) {
  await wrapper.find('input[name="email"]').setValue(email)
  await wrapper.find('form').trigger('submit')
  await flushPromises()
}

describe.each(trees(PasskeyForm, WebsidePasskeyForm))('$tree Account/Signup/PasskeyForm', ({ tree, C }) => {
  const mountForm = () => mountSuspended(C, { route: false })

  // The server's page takes input before its scripts run.
  it('keeps what was typed before the page was ready', async () => {
    const values = { email: 'early@example.com' }

    expect(await fillBeforeHydration(C, values)).toEqual(values)
  })

  it('starts the passkey sign-up for the email given', async () => {
    const wrapper = await mountForm()

    await submit(wrapper, 'new@example.com')

    expect(signUpByPasskey).toHaveBeenCalledWith({ email: 'new@example.com', marketing_opt_out: false })
    // Kept to start again with, should the step this opens end.
    expect(useAuthAddress().value).toBe('new@example.com')
    useAuthAddress().value = ''
    expect(wrapper.emitted('signUpByPasskey')).toHaveLength(1)
  })

  it('sends the refusal of marketing email with the sign-up', async () => {
    const wrapper = await mountForm()
    const box = checkboxLabelled(wrapper, REFUSAL)!
    expect(box.attributes('aria-checked')).toBe('false')

    await box.trigger('click')
    await submit(wrapper, 'new@example.com')

    expect(signUpByPasskey).toHaveBeenCalledExactlyOnceWith({ email: 'new@example.com', marketing_opt_out: true })
  })

  it.runIf(tree === 'webside')('toasts a success once allauth answers', async () => {
    const wrapper = await mountForm()

    await submit(wrapper, 'new@example.com')

    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'success' }))
  })

  it.runIf(tree === 'default')('claims no passkey before one is made', async () => {
    const wrapper = await mountForm()

    await submit(wrapper, 'new@example.com')

    expect(signUpByPasskey).toHaveBeenCalled()
    expect(toastAdd).not.toHaveBeenCalled()
  })

  it('moves on to creating the passkey when allauth asks for it', async () => {
    signUpByPasskey.mockRejectedValue(asProxiedError(makePendingFlowResponse('mfa_signup_webauthn')))
    const wrapper = await mountForm()

    await submit(wrapper, 'new@example.com')

    expect(navigateToMock).toHaveBeenCalledWith(expect.objectContaining({
      path: useLocalePath()('account-signup-passkey-create'),
    }))
    expect(wrapper.findComponent({ name: 'UAlert' }).exists()).toBe(false)
    expect(toastAdd).not.toHaveBeenCalled()
  })

  it('refuses an address that is not an email', async () => {
    const wrapper = await mountForm()

    await submit(wrapper, 'not-an-email')

    expect(signUpByPasskey).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain(useNuxtApp().$i18n.t('validation.email.valid'))
  })

  it('shows the error and what allauth objected to', async () => {
    signUpByPasskey.mockRejectedValue(EMAIL_TAKEN)
    const wrapper = await mountForm()

    await submit(wrapper, 'taken@example.com')

    expect(wrapper.findComponent({ name: 'UAlert' }).exists()).toBe(true)
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'error' }))
    expect(wrapper.emitted('signUpByPasskey')).toBeUndefined()
  })
})
