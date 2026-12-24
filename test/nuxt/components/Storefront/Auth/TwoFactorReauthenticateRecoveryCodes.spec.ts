import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import ReauthenticateRecoveryCodes from '~/components/Storefront/Auth/TwoFactorReauthenticateRecoveryCodes.vue'
import WebsideReauthenticateRecoveryCodes from '~/components/variants/webside/Storefront/Auth/TwoFactorReauthenticateRecoveryCodes.vue'
import { asProxiedError, makeBadResponse } from '~~/test/fixtures/allauth'
import { trees } from '~~/test/helpers/trees'
import { setTenant } from '~~/test/helpers/tenant'
import { fillBeforeHydration } from '~~/test/helpers/hydration'

/**
 * Confirming a security change with a recovery code (eight digits, allauth's
 * default): `useCodeReauthentication` and
 * `useAuthEventGuard`, shared by both trees. A refused code is cleared so
 * the shopper types it again; where the shopper goes after confirming is
 * the auth plugin's `auth:change` chain. The webside design says a code is
 * too short in a toast where the default just waits. Mocked at
 * `useAllAuthAuthentication`.
 */

const { twoFaReauthenticate, toastAdd, navigateToMock } = vi.hoisted(() => ({
  twoFaReauthenticate: vi.fn((_body: unknown) => Promise.resolve({ status: 200 })),
  toastAdd: vi.fn(),
  navigateToMock: vi.fn(),
}))
mockNuxtImport('useAllAuthAuthentication', () => () => ({ twoFaReauthenticate }))
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))
mockNuxtImport('navigateTo', () => navigateToMock)

const WRONG_CODE = asProxiedError(makeBadResponse({ code: 'incorrect_code', param: 'code', message: 'Incorrect code.' }))

beforeEach(() => {
  // A store with customer accounts: every page under /account names its gate (`customer-accounts-enabled`).
  setTenant()
  useState('authEvent').value = AuthChangeEvent.REAUTHENTICATION_REQUIRED
  twoFaReauthenticate.mockResolvedValue({ status: 200 })
})

describe.each(trees(ReauthenticateRecoveryCodes, WebsideReauthenticateRecoveryCodes))('$tree Storefront/Auth/TwoFactorReauthenticateRecoveryCodes', ({ tree, C }) => {
  const mountPage = () => mountSuspended(C, { route: '/account/2fa/reauthenticate/recovery-codes' })

  async function submit(wrapper: VueWrapper, code: string) {
    await wrapper.find('input').setValue(code)
    await wrapper.find('form').trigger('submit')
    await flushPromises()
  }

  // The server's page takes input before its scripts run.
  it('keeps what was typed before the page was ready', async () => {
    const values: Record<string, string> = tree === 'default' ? { code: 'abcd1234' } : { recoveryCode: 'abcd1234' }

    expect(await fillBeforeHydration(C, values)).toEqual(values)
  })

  // A `maxlength` would cut a pasted code off where its spaces fill it.
  it('confirms with the code typed, its white space dropped', async () => {
    const wrapper = await mountPage()
    expect(wrapper.find('input').attributes('maxlength')).toBeUndefined()

    await submit(wrapper, '  1234 5678 ')

    expect(twoFaReauthenticate).toHaveBeenCalledExactlyOnceWith({ code: '12345678' })
    expect(toastAdd).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ color: 'success' }))
  })

  it.each(['1234567', '123456789'])('sends nothing for %s, not eight digits, and says so', async (code) => {
    const wrapper = await mountPage()

    await submit(wrapper, code)

    expect(twoFaReauthenticate).not.toHaveBeenCalled()
    // The webside design says it in a toast, the default by its disabled button.
    expect(toastAdd.mock.calls.map(([toast]) => toast.color)).toEqual(tree === 'webside' ? ['error'] : [])
    expect(wrapper.find('button[type="submit"]').attributes('disabled') !== undefined).toBe(tree === 'default')
  })

  it('says what allauth refused and clears the field to type again', async () => {
    twoFaReauthenticate.mockRejectedValue(WRONG_CODE)
    const wrapper = await mountPage()

    await submit(wrapper, '12345678')

    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'error' }))
    expect(toastAdd).not.toHaveBeenCalledWith(expect.objectContaining({ color: 'success' }))
    expect(wrapper.find('input').element).toHaveProperty('value', '')
  })

  it('puts the cursor back in the field after a refusal', async () => {
    twoFaReauthenticate.mockRejectedValue(WRONG_CODE)
    const wrapper = await mountSuspended(C, { route: '/account/2fa/reauthenticate/recovery-codes', attachTo: document.body })

    await submit(wrapper, '12345678')

    expect(document.activeElement).toBe(wrapper.find('input').element)
    wrapper.unmount()
  })

  it('sends a visitor nobody asked to re-authenticate home', async () => {
    useState('authEvent').value = AuthChangeEvent.LOGGED_IN

    await mountPage()

    expect(navigateToMock).toHaveBeenCalledWith(useLocalePath()('index'))
  })
})
