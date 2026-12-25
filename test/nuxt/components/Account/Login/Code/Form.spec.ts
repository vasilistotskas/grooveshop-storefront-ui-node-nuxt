import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import LoginCodeForm from '~/components/Account/Login/Code/Form.vue'
import WebsideLoginCodeForm from '~/components/variants/webside/Account/Login/Code/Form.vue'
import { trees } from '~~/test/helpers/trees'
import { asProxiedError, makeBadResponse, makeDailyLimitError, makePendingFlowResponse } from '~~/test/fixtures/allauth'
import { setTenant } from '~~/test/helpers/tenant'
import { fillBeforeHydration } from '~~/test/helpers/hydration'

/**
 * Asking allauth to email a one-time sign-in code. Mocked at
 * `useAllAuthAuthentication` (the allauth boundary); the pending-flow
 * hand-off and the error toasts are the app's real utils. The two trees
 * share their `<script>`.
 *
 * allauth accepts the request by replying 401 with `login_by_code`
 * pending — `$fetch` throws it, and the form must read it as success.
 */
const { requestLoginCode, navigateToMock, toastAdd } = vi.hoisted(() => ({
  requestLoginCode: vi.fn((_body: { email: string }) => Promise.resolve({ status: 200 })),
  navigateToMock: vi.fn(),
  toastAdd: vi.fn(),
}))
mockNuxtImport('useAllAuthAuthentication', () => () => ({ requestLoginCode }))
mockNuxtImport('navigateTo', () => navigateToMock)
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))

/** allauth's reply to a code request it accepted, as the Nuxt proxy forwards it. */
const CODE_SENT = asProxiedError(makePendingFlowResponse('login_by_code'))

const UNKNOWN_EMAIL = asProxiedError(makeBadResponse({ code: 'unknown_email', param: 'email', message: 'Δεν βρέθηκε λογαριασμός με αυτό το email.' }))

const RATE_LIMITED = { status: 429, data: { statusCode: 429, data: { status: 429 } } }

/** The component's own `<i18n>` copy (el) — the strings this form owns. */
const COPY = {
  successTitle: 'Το Email στάλθηκε',
  successDescription: 'Έλεγξε το email σου για τον κωδικό σύνδεσης.',
  errorTitle: 'Σφάλμα αποστολής',
}

const CODE_PAGE = () => useLocalePath()('account-login-code')
const CONFIRM_PAGE = () => useLocalePath()('account-login-code-confirm')

beforeEach(() => {
  // A store with customer accounts: every page under /account names its gate (`customer-accounts-enabled`).
  setTenant()
  requestLoginCode.mockResolvedValue({ status: 200 })
})

/** Type `email` (none: leave the field untouched) and submit. */
async function submitEmail(wrapper: VueWrapper, email: string | null = 'shopper@example.com') {
  if (email !== null) await wrapper.find('input[type="email"]').setValue(email)
  await wrapper.find('form').trigger('submit')
  await flushPromises()
}

const successToast = expect.objectContaining({
  title: COPY.successTitle,
  description: COPY.successDescription,
  color: 'success',
})

describe.each(trees(LoginCodeForm, WebsideLoginCodeForm))('$tree Account/Login/Code/Form', ({ C }) => {
  const mountForm = (route = CODE_PAGE()) => mountSuspended(C, { route })

  it('says that the address has reached its limit of the day, and takes another', async () => {
    requestLoginCode.mockRejectedValueOnce(makeDailyLimitError())
    const wrapper = await mountForm()

    await submitEmail(wrapper)

    expect(wrapper.text()).toContain('Πολλοί λάθος κωδικοί για σήμερα')
    expect(wrapper.text()).not.toContain(COPY.errorTitle)
    expect(toastAdd).not.toHaveBeenCalled()

    // The same address again: the answer is on the page already.
    await submitEmail(wrapper)
    expect(requestLoginCode).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('Πολλοί λάθος κωδικοί για σήμερα')

    requestLoginCode.mockRejectedValueOnce(CODE_SENT)
    await submitEmail(wrapper, 'other@example.com')

    expect(wrapper.text()).not.toContain('Πολλοί λάθος κωδικοί για σήμερα')
    expect(toastAdd).toHaveBeenCalledWith(successToast)
  })

  // The server's page takes input before its scripts run.
  it('keeps what was typed before the page was ready', async () => {
    const values = { email: 'early@example.com' }

    expect(await fillBeforeHydration(C, values)).toEqual(values)
  })

  it('asks allauth to email a code to the address typed, then says so', async () => {
    const wrapper = await mountForm()

    await submitEmail(wrapper)

    expect(requestLoginCode).toHaveBeenCalledWith({ email: 'shopper@example.com' })
    expect(toastAdd).toHaveBeenCalledWith(successToast)
    expect(wrapper.emitted('requestLoginCode')).toHaveLength(1)
    expect(wrapper.text()).not.toContain(COPY.errorTitle)
  })

  it('remembers the address, to start again with if the step ends', async () => {
    useAuthAddress().value = ''
    const wrapper = await mountForm()

    await submitEmail(wrapper, 'maria@example.com')

    expect(useAuthAddress().value).toBe('maria@example.com')
    useAuthAddress().value = ''
  })

  it('reads allauth\'s pending `login_by_code` as sent and moves to the confirm step, keeping `next`', async () => {
    requestLoginCode.mockRejectedValue(CODE_SENT)
    const wrapper = await mountForm(`${CODE_PAGE()}?next=/account/orders`)

    await submitEmail(wrapper)

    expect(navigateToMock).toHaveBeenCalledWith({ path: CONFIRM_PAGE(), query: { next: '/account/orders' } })
    expect(toastAdd).toHaveBeenCalledTimes(1)
    expect(toastAdd).toHaveBeenCalledWith(successToast)
    expect(wrapper.emitted('requestLoginCode')).toHaveLength(1)
    expect(wrapper.text()).not.toContain(COPY.errorTitle)
  })

  it('never carries an off-site `next` into the confirm step', async () => {
    requestLoginCode.mockRejectedValue(CODE_SENT)
    const wrapper = await mountForm(`${CODE_PAGE()}?next=//evil.example/steal`)

    await submitEmail(wrapper)

    expect(navigateToMock).toHaveBeenCalledWith({ path: CONFIRM_PAGE(), query: undefined })
  })

  it('counts it as sent when the auth hook has already moved to the confirm step', async () => {
    // ofetch awaits the global `auth:change` interceptor before it
    // rejects, so by the time the form's catch runs the app may already
    // be on the confirm page. That is the advance, not a same-step retry.
    requestLoginCode.mockImplementation(async () => {
      await useRouter().push(CONFIRM_PAGE())
      throw CODE_SENT
    })
    const wrapper = await mountForm()

    await submitEmail(wrapper)
    // A real navigation outlasts a microtask flush.
    await vi.waitFor(() => expect(toastAdd).toHaveBeenCalled())

    expect(useRouter().currentRoute.value.path).toBe(CONFIRM_PAGE())
    expect(toastAdd).toHaveBeenCalledWith(successToast)
    expect(wrapper.emitted('requestLoginCode')).toHaveLength(1)
    expect(navigateToMock).not.toHaveBeenCalled()
  })

  it('treats a pending flow that points back at its own page as a failure', async () => {
    // Mounted on the confirm page, `login_by_code` pending means "the
    // same step again" — the form must not claim the code was sent.
    requestLoginCode.mockRejectedValue(CODE_SENT)
    const wrapper = await mountForm(CONFIRM_PAGE())

    await submitEmail(wrapper)

    expect(navigateToMock).not.toHaveBeenCalled()
    expect(wrapper.emitted('requestLoginCode')).toBeUndefined()
    expect(toastAdd).not.toHaveBeenCalledWith(successToast)
    expect(wrapper.text()).toContain(COPY.errorTitle)
  })

  it('shows the error and allauth\'s own message for an address it refuses', async () => {
    // `unknown_email` has no translation, so allauth's message is the one read.
    requestLoginCode.mockRejectedValue(UNKNOWN_EMAIL)
    const wrapper = await mountForm()

    await submitEmail(wrapper)

    expect(wrapper.text()).toContain(COPY.errorTitle)
    expect(toastAdd).toHaveBeenCalledWith({ title: 'Δεν βρέθηκε λογαριασμός με αυτό το email.', color: 'error' })
    expect(wrapper.emitted('requestLoginCode')).toBeUndefined()
    expect(navigateToMock).not.toHaveBeenCalled()
  })

  it('warns about too many requests instead of a generic failure', async () => {
    requestLoginCode.mockRejectedValue(RATE_LIMITED)
    const wrapper = await mountForm()

    await submitEmail(wrapper)

    expect(toastAdd).toHaveBeenCalledWith({ title: useNuxtApp().$i18n.t('error.rate_limited'), color: 'warning' })
    expect(toastAdd).toHaveBeenCalledTimes(1)
  })

  it('clears an earlier failure when the next request succeeds', async () => {
    requestLoginCode.mockRejectedValueOnce(UNKNOWN_EMAIL)
    const wrapper = await mountForm()

    await submitEmail(wrapper)
    expect(wrapper.text()).toContain(COPY.errorTitle)

    await submitEmail(wrapper)
    expect(wrapper.text()).not.toContain(COPY.errorTitle)
  })

  it.each([
    ['no address', null, 'validation.required'],
    ['an invalid address', 'not-an-email', 'validation.email.valid'],
  ])('does not ask allauth with %s', async (_case, email, key) => {
    const wrapper = await mountForm()

    await submitEmail(wrapper, email)

    expect(requestLoginCode).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain(useNuxtApp().$i18n.t(key))
  })

  it('shows the submit button busy until allauth answers', async () => {
    let settle!: (value: { status: number }) => void
    requestLoginCode.mockReturnValue(new Promise((resolve) => {
      settle = resolve
    }))
    const wrapper = await mountForm()
    const submit = () => wrapper.find('button[type="submit"]')

    await submitEmail(wrapper)
    expect(submit().attributes('disabled')).toBeDefined()

    settle({ status: 200 })
    await flushPromises()
    expect(submit().attributes('disabled')).toBeUndefined()
  })
})
