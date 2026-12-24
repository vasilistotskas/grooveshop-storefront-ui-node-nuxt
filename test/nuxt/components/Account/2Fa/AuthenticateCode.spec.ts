import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import AuthenticateCode from '~/components/Account/2Fa/AuthenticateCode.vue'
import WebsideAuthenticateCode from '~/components/variants/webside/Account/2Fa/AuthenticateCode.vue'
import { trees } from '~~/test/helpers/trees'
import { asProxiedError, makeBadResponse, makePendingFlowResponse, makeSessionResponse } from '~~/test/fixtures/allauth'
import type { AllAuthFlow } from '~~/shared/openapi-allauth/types.gen'
import { setTenant } from '~~/test/helpers/tenant'
import { fillBeforeHydration } from '~~/test/helpers/hydration'
import { boxedCode, codeBoxes, typeInBoxes } from '~~/test/helpers/codeBoxes'

/**
 * The second-factor code step of sign-in (TOTP or a recovery code). It
 * only makes sense while allauth has `mfa_authenticate` pending, read
 * from the `auth-state` the auth plugin keeps. Mocked at
 * `useAllAuthAuthentication`. The two trees share their `<script>`.
 */
const { twoFaAuthenticate, navigateToMock, toastAdd } = vi.hoisted(() => ({
  twoFaAuthenticate: vi.fn(),
  navigateToMock: vi.fn(),
  toastAdd: vi.fn(),
}))
mockNuxtImport('useAllAuthAuthentication', () => () => ({ twoFaAuthenticate }))
mockNuxtImport('navigateTo', () => navigateToMock)
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))

const pendingMfa = (types: AllAuthFlow['types']) => makePendingFlowResponse('mfa_authenticate', { types })
const SIGNED_IN = makeSessionResponse()
const WRONG_CODE = asProxiedError(makeBadResponse({ code: 'incorrect_code', param: 'code', message: 'Incorrect code.' }))

beforeEach(() => {
  // A store with customer accounts: every page under /account names its gate (`customer-accounts-enabled`).
  setTenant()
  useState('auth-state').value = pendingMfa(['totp', 'recovery_codes'])
  useAuthStore().session = undefined
  twoFaAuthenticate.mockResolvedValue(SIGNED_IN)
})

async function enterCode(wrapper: VueWrapper, code: string) {
  await wrapper.findComponent({ name: 'UPinInput' }).setValue(code.split(''))
  await flushPromises()
}

/** The default takes a recovery code in one text field, as the board draws it. */
async function enterRecoveryCode(wrapper: VueWrapper, code: string) {
  await wrapper.get('input[autocomplete="one-time-code"]').setValue(code)
  await flushPromises()
}

describe.each(trees(AuthenticateCode, WebsideAuthenticateCode))('$tree Account/2Fa/AuthenticateCode', ({ tree, C }) => {
  const mountCode = (authenticatorType = 'totp') =>
    mountSuspended(C, { props: { authenticatorType }, route: '/account/2fa/authenticate/totp' })

  // The server's page takes input before its scripts run.
  it('keeps what was typed before the page was ready', async () => {
    const values = { code: '1234' }

    expect(await fillBeforeHydration(C, values)).toEqual(values)
  })

  it('signs in as soon as the sixth digit is entered', async () => {
    const wrapper = await mountCode()

    await enterCode(wrapper, '123456')

    expect(twoFaAuthenticate).toHaveBeenCalledWith({ code: '123456' })
    expect(useAuthStore().session).toEqual(SIGNED_IN.data)
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'success' }))
    expect(wrapper.emitted('twoFaAuthenticate')).toHaveLength(1)
  })

  it('waits for all eight digits of a recovery code', async () => {
    const wrapper = await mountCode('recovery_codes')
    const enter = tree === 'default' ? enterRecoveryCode : enterCode

    await enter(wrapper, '123456')
    expect(twoFaAuthenticate).not.toHaveBeenCalled()
    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeDefined()

    await enter(wrapper, '12345678')
    expect(twoFaAuthenticate).toHaveBeenCalledWith({ code: '12345678' })
  })

  it('says the code was wrong and keeps the shopper on the step', async () => {
    twoFaAuthenticate.mockRejectedValue(WRONG_CODE)
    const wrapper = await mountCode()

    await enterCode(wrapper, '000000')

    expect(wrapper.findComponent({ name: 'UAlert' }).text()).toContain('Ο κωδικός που εισαγάγατε δεν είναι έγκυρος.')
    expect(navigateToMock).not.toHaveBeenCalled()
    expect(wrapper.emitted('twoFaAuthenticate')).toBeUndefined()
  })

  it('empties the boxes after a refusal and puts the cursor in the first', async () => {
    twoFaAuthenticate.mockRejectedValue(WRONG_CODE)
    const wrapper = await mountSuspended(C, { props: { authenticatorType: 'totp' }, route: '/account/2fa/authenticate/totp', attachTo: document.body })

    await typeInBoxes(wrapper, '000000')

    expect(twoFaAuthenticate.mock.calls).toEqual([[{ code: '000000' }]])
    expect(boxedCode(wrapper)).toBe('')
    expect(document.activeElement).toBe(codeBoxes(wrapper)[0]!.element)
    wrapper.unmount()
  })

  // The default takes it in one field, which a `maxlength` would cut off.
  it.runIf(tree === 'default')('drops the white space of a pasted recovery code', async () => {
    const wrapper = await mountCode('recovery_codes')
    expect(wrapper.get('input[autocomplete="one-time-code"]').attributes('maxlength')).toBeUndefined()

    await enterRecoveryCode(wrapper, ' 1234 5678 ')

    expect(twoFaAuthenticate.mock.calls).toEqual([[{ code: '12345678' }]])
  })

  it('puts the cursor back where a refused recovery code is typed', async () => {
    twoFaAuthenticate.mockRejectedValue(WRONG_CODE)
    const wrapper = await mountSuspended(C, { props: { authenticatorType: 'recovery_codes' }, route: '/account/2fa/authenticate/recovery-codes', attachTo: document.body })
    const enter = tree === 'default' ? enterRecoveryCode : enterCode

    await enter(wrapper, '12345678')

    expect(boxedCode(wrapper)).toBe('')
    expect(document.activeElement).toBe(codeBoxes(wrapper)[0]!.element)
    wrapper.unmount()
  })

  // Five wrong codes and allauth turns the sixth try away without reading it.
  it('keeps a code allauth turned away unread, to send again', async () => {
    twoFaAuthenticate.mockRejectedValueOnce(asProxiedError(makeBadResponse({ code: 'too_many_login_attempts', message: 'Too many failed login attempts.' })))
    const wrapper = await mountCode()

    await typeInBoxes(wrapper, '123456')

    expect(boxedCode(wrapper)).toBe('123456')
    expect(wrapper.findComponent({ name: 'UAlert' }).exists()).toBe(false)

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(twoFaAuthenticate.mock.calls).toEqual([[{ code: '123456' }], [{ code: '123456' }]])
  })

  // Typed a moment early, the authenticator's code is right seconds later.
  it('sends an authenticator code again when it is typed again', async () => {
    twoFaAuthenticate.mockRejectedValueOnce(WRONG_CODE)
    const wrapper = await mountCode()

    await typeInBoxes(wrapper, '123456')
    await typeInBoxes(wrapper, '123456')

    expect(twoFaAuthenticate.mock.calls).toEqual([[{ code: '123456' }], [{ code: '123456' }]])
  })

  it('does not call the code wrong when the request itself failed', async () => {
    twoFaAuthenticate.mockRejectedValue(Object.assign(new Error('Too Many Requests'), { status: 429 }))
    const wrapper = await mountCode()

    await enterCode(wrapper, '123456')

    expect(wrapper.findComponent({ name: 'UAlert' }).exists()).toBe(false)
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'warning' }))
  })

  it('moves on to the next pending step allauth asks for', async () => {
    twoFaAuthenticate.mockRejectedValue(asProxiedError(makePendingFlowResponse('verify_email')))
    const wrapper = await mountCode()

    await enterCode(wrapper, '123456')

    expect(navigateToMock).toHaveBeenCalledWith({ path: useLocalePath()('account-verify-email'), query: undefined })
    expect(wrapper.findComponent({ name: 'UAlert' }).exists()).toBe(false)
  })

  it('sends a visitor with no second factor pending home', async () => {
    useState('auth-state').value = SIGNED_IN

    await mountCode()

    expect(navigateToMock).toHaveBeenCalledWith(useLocalePath()('index'))
  })
})
