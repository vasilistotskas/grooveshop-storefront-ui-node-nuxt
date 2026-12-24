import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import ChangeForm from '~/components/Account/Password/ChangeForm.vue'
import WebsideChangeForm from '~/components/variants/webside/Account/Password/ChangeForm.vue'
import type { AllAuthAuthenticatedResponse } from '~~/shared/openapi-allauth/types.gen'
import { trees } from '~~/test/helpers/trees'
import { fillBeforeHydration } from '~~/test/helpers/hydration'

/**
 * Changing — or, for an account created through a social provider,
 * first setting — the password. Whether the account has a usable
 * password is the session's `has_usable_password`, read through the auth
 * store; mocked at `useAllAuthAccount`. The two trees share the logic
 * (`usePasswordChange`); each goes to its own account page afterwards.
 */
const { changePassword, navigateToMock, toastAdd } = vi.hoisted(() => ({
  changePassword: vi.fn((_body: unknown) => Promise.resolve({ status: 200 })),
  navigateToMock: vi.fn(),
  toastAdd: vi.fn(),
}))
mockNuxtImport('useAllAuthAccount', () => () => ({ changePassword }))
mockNuxtImport('navigateTo', () => navigateToMock)
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))

function signIn(hasUsablePassword: boolean) {
  const session: AllAuthAuthenticatedResponse['data'] = {
    user: { id: 7, display: 'Shopper', email: 'shopper@example.com', has_usable_password: hasUsablePassword },
    methods: [],
  }
  useAuthStore().session = session
}

beforeEach(() => {
  signIn(true)
})

async function fill(wrapper: VueWrapper, fields: { current?: string, next: string, confirm?: string }) {
  if (fields.current !== undefined) await wrapper.find('input[autocomplete="current-password"]').setValue(fields.current)
  const [next, confirm] = wrapper.findAll('input[autocomplete="new-password"]')
  await next!.setValue(fields.next)
  await confirm!.setValue(fields.confirm ?? fields.next)
  await wrapper.find('form').trigger('submit')
  await flushPromises()
}

/** Each tree's own words (el) and destination. */
const OWN = {
  default: { mustMatch: { field: 'Νέος κωδικός', other: 'Επιβεβαίωση νέου κωδικού' }, set: 'Ορισμός κωδικού', destination: 'account-security' as const, icon: undefined },
  webside: { mustMatch: { field: 'Νέος κωδικός', other: 'Επιβεβαίωση κωδικού' }, set: 'Όρισε κωδικό', destination: 'account' as const, icon: 'i-heroicons-check-circle' },
}

describe.each(trees(ChangeForm, WebsideChangeForm))('$tree Account/Password/ChangeForm', ({ tree, C }) => {
  const own = OWN[tree]
  const mountForm = () => mountSuspended(C, { route: false })

  // The server's page takes input before its scripts run.
  it('keeps what was typed before the page was ready', async () => {
    const values = { new_password: 'typed early 1', confirm_password: 'typed early 1' }

    expect(await fillBeforeHydration(C, values)).toEqual(values)
  })

  it('changes the password with the current one, then goes to its account page', async () => {
    const wrapper = await mountForm()

    await fill(wrapper, { current: 'Παλιός2023', next: 'Καλημέρα2024' })

    expect(changePassword).toHaveBeenCalledWith({ current_password: 'Παλιός2023', new_password: 'Καλημέρα2024' })
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({
      title: useNuxtApp().$i18n.t('auth.password.change.success'),
      color: 'success',
      icon: own.icon,
    }))
    expect(navigateToMock).toHaveBeenCalledExactlyOnceWith(useLocalePath()(own.destination))
  })

  it.each([
    ['the current password is missing', { current: '', next: 'Καλημέρα2024' }, () => useNuxtApp().$i18n.t('validation.required')],
    ['the new password is the current one', { current: 'Καλημέρα2024', next: 'Καλημέρα2024' }, () => useNuxtApp().$i18n.t('validation.password.must_not_be_same')],
    ['the confirmation differs', { current: 'Παλιός2023', next: 'Καλημέρα2024', confirm: 'Καλημέρα2025' }, () =>
      useNuxtApp().$i18n.t('validation.must_match', own.mustMatch)],
    ['the new password is all digits', { current: 'Παλιός2023', next: '12345678' }, () => useNuxtApp().$i18n.t('validation.password.entirely_numeric')],
  ])('refuses when %s', async (_case, fields, message) => {
    const wrapper = await mountForm()

    await fill(wrapper, fields)

    expect(wrapper.text()).toContain(message())
    expect(changePassword).not.toHaveBeenCalled()
  })

  it('lets an account without a password set one, with no current-password field', async () => {
    signIn(false)
    const wrapper = await mountForm()

    expect(wrapper.find('input[autocomplete="current-password"]').exists()).toBe(false)
    expect(wrapper.get('button[type="submit"]').text()).toBe(own.set)

    await fill(wrapper, { next: 'Καλημέρα2024' })

    expect(changePassword).toHaveBeenCalledWith({ current_password: '', new_password: 'Καλημέρα2024' })
  })

  it('shows what allauth rejected and stays on the form', async () => {
    changePassword.mockRejectedValue({
      data: { statusCode: 400, data: { status: 400, errors: [{ code: 'enter_current_password', param: 'current_password', message: 'Please type your current password.' }] } },
    })
    const wrapper = await mountForm()

    await fill(wrapper, { current: 'Λάθος2023', next: 'Καλημέρα2024' })

    const { t, te } = useNuxtApp().$i18n
    expect(toastAdd).toHaveBeenCalledWith({
      title: te('validation.api.enter_current_password') ? t('validation.api.enter_current_password') : 'Please type your current password.',
      color: 'error',
    })
    expect(navigateToMock).not.toHaveBeenCalled()
    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeUndefined()
  })

  it('does not send a second request while one is in flight', async () => {
    const pending = Promise.withResolvers<{ status: number }>()
    changePassword.mockReturnValue(pending.promise)
    const wrapper = await mountForm()

    await fill(wrapper, { current: 'Παλιός2023', next: 'Καλημέρα2024' })
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    pending.resolve({ status: 200 })
    await flushPromises()

    expect(changePassword).toHaveBeenCalledTimes(1)
  })

  it('rates the new password as it is typed (Greek letters count)', async () => {
    const wrapper = await mountForm()

    expect(wrapper.text()).not.toContain('Ισχυρός')
    await wrapper.findAll('input[autocomplete="new-password"]')[0]!.setValue('Καλημέρα2024')

    expect(wrapper.text()).toContain('Ισχυρός')
  })

  it('rates a password that meets two rules as weak', async () => {
    const wrapper = await mountForm()

    await wrapper.findAll('input[autocomplete="new-password"]')[0]!.setValue('abcdefgh')

    expect(wrapper.text()).toContain('Αδύναμος')
  })

  it.runIf(tree === 'default')('cancels back to Security', async () => {
    const wrapper = await mountForm()

    const cancel = wrapper.findAll('a').find(link => link.text() === 'Άκυρο')!

    expect(cancel.attributes('href')).toBe('/account/security')
  })
})
