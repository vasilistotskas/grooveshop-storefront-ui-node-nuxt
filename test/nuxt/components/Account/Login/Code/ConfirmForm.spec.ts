import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import LoginCodeConfirmForm from '~/components/Account/Login/Code/ConfirmForm.vue'
import WebsideLoginCodeConfirmForm from '~/components/variants/webside/Account/Login/Code/ConfirmForm.vue'
import { trees } from '~~/test/helpers/trees'
import { setTenant } from '~~/test/helpers/tenant'
import { asProxiedError, makeBadResponse, makeDailyLimitError, makePendingFlowResponse } from '~~/test/fixtures/allauth'
import { fillBeforeHydration } from '~~/test/helpers/hydration'
import { boxedCode, codeBoxes, typeInBoxes } from '~~/test/helpers/codeBoxes'

/**
 * Entering the emailed one-time code. Mocked at
 * `useAllAuthAuthentication`; the pending-flow hand-off and error
 * toasts are the app's real utils, and the router is real. The two
 * trees share their `<script>`.
 *
 * A valid code on an account with a second factor does not finish the
 * sign-in: allauth answers 401 with `mfa_authenticate` pending, which is
 * the next step, not a wrong code.
 */
const { confirmLoginCode, resendLoginCode, navigateToMock, toastAdd } = vi.hoisted(() => ({
  confirmLoginCode: vi.fn((_body: { code: string }) => Promise.resolve({ status: 200 })),
  resendLoginCode: vi.fn(() => Promise.resolve({ status: 200 })),
  navigateToMock: vi.fn(),
  toastAdd: vi.fn(),
}))
mockNuxtImport('useAllAuthAuthentication', () => () => ({ confirmLoginCode, resendLoginCode }))
mockNuxtImport('navigateTo', () => navigateToMock)
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))

/** allauth's 401 after a valid code on a two-factor account. */
const MFA_PENDING = asProxiedError(makePendingFlowResponse('mfa_authenticate', { types: ['totp'] }))

/** `login_by_code` still pending: allauth wants the same step again. */
const SAME_STEP = asProxiedError(makePendingFlowResponse('login_by_code'))

/** allauth's 409: nothing is pending any more, so there is no sign-in to confirm. */
const NOTHING_PENDING = asProxiedError({ status: 409 })

const ENDED = {
  el: { title: 'Αυτή η διαδικασία σύνδεσης έληξε', action: 'Ξεκίνα ξανά' },
  en: { title: 'This sign-in has ended', action: 'Start again' },
}

const INCORRECT_CODE = asProxiedError(makeBadResponse({ code: 'incorrect_code', param: 'code', message: 'Incorrect code.' }))

/** The component's own `<i18n>` copy (el) — the strings this form owns. */
const COPY = {
  errorTitle: 'Μη έγκυρος κωδικός',
  // The default speaks to the shopper in the second person singular.
  signedIn: {
    webside: { loggedIn: 'Συνδεθήκατε επιτυχώς', welcomeBack: 'Καλώς ήρθατε πίσω!' },
    default: { loggedIn: 'Συνδέθηκες', welcomeBack: 'Καλώς ήρθες ξανά' },
  },
}

const CONFIRM_PAGE = () => useLocalePath()('account-login-code-confirm')
const TOTP_PAGE = () => useLocalePath()('account-2fa-authenticate-totp')

afterEach(() => {
  vi.useRealTimers()
})

beforeEach(() => {
  // A store with customer accounts: every page under /account names its gate (`customer-accounts-enabled`).
  setTenant({ availableLocales: ['el', 'en'] })
  confirmLoginCode.mockResolvedValue({ status: 200 })
})

async function typeCode(wrapper: VueWrapper, code: string) {
  await wrapper.findComponent({ name: 'UPinInput' }).setValue(code.split(''))
  await flushPromises()
}

const submitButton = (wrapper: VueWrapper) => wrapper.find('button[type="submit"]')

describe.each(trees(LoginCodeConfirmForm, WebsideLoginCodeConfirmForm))('$tree Account/Login/Code/ConfirmForm', ({ tree, C }) => {
  const mountForm = (route = CONFIRM_PAGE()) => mountSuspended(C, { route })

  // The server's page takes input before its scripts run.
  it('keeps what was typed before the page was ready', async () => {
    const values = { code: '12345' }

    expect(await fillBeforeHydration(C, values)).toEqual(values)
  })

  it('signs in as soon as the sixth digit is typed, then goes home', async () => {
    const wrapper = await mountForm()

    await typeCode(wrapper, '482913')
    await vi.waitFor(() => expect(useRouter().currentRoute.value.path).toBe(useLocalePath()('index')))

    expect(confirmLoginCode).toHaveBeenCalledTimes(1)
    expect(confirmLoginCode).toHaveBeenCalledWith({ code: '482913' })
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({
      title: COPY.signedIn[tree].loggedIn,
      description: COPY.signedIn[tree].welcomeBack,
      color: 'success',
    }))
    expect(wrapper.emitted('confirmLoginCode')).toHaveLength(1)
  })

  it('keeps the button disabled and asks nothing until all six digits are in', async () => {
    const wrapper = await mountForm()

    await typeCode(wrapper, '48291')

    expect(submitButton(wrapper).attributes('disabled')).toBeDefined()
    expect(confirmLoginCode).not.toHaveBeenCalled()
  })

  it('hands a two-factor account to its challenge page instead of reporting a bad code', async () => {
    confirmLoginCode.mockRejectedValue(MFA_PENDING)
    const wrapper = await mountForm(`${CONFIRM_PAGE()}?next=/account/orders`)

    await typeCode(wrapper, '482913')

    expect(navigateToMock).toHaveBeenCalledWith({ path: TOTP_PAGE(), query: { next: '/account/orders' } })
    expect(wrapper.text()).not.toContain(COPY.errorTitle)
    expect(toastAdd).not.toHaveBeenCalled()
    expect(useRouter().currentRoute.value.path).toBe(CONFIRM_PAGE())
  })

  it('counts it as the advance when the auth hook has already moved to the challenge', async () => {
    // ofetch awaits the global `auth:change` interceptor before it
    // rejects, so the app can be on the challenge page by the time the
    // form's catch runs.
    confirmLoginCode.mockImplementation(async () => {
      await useRouter().push(TOTP_PAGE())
      throw MFA_PENDING
    })
    const wrapper = await mountForm()

    await typeCode(wrapper, '482913')
    await vi.waitFor(() => expect(useRouter().currentRoute.value.path).toBe(TOTP_PAGE()))
    await flushPromises()

    expect(wrapper.text()).not.toContain(COPY.errorTitle)
    expect(toastAdd).not.toHaveBeenCalled()
    expect(navigateToMock).not.toHaveBeenCalled()
  })

  it('reports a wrong code with its translated reason, and the alert can be dismissed', async () => {
    confirmLoginCode.mockRejectedValue(INCORRECT_CODE)
    const wrapper = await mountForm()

    await typeCode(wrapper, '000000')

    expect(wrapper.text()).toContain(COPY.errorTitle)
    expect(toastAdd).toHaveBeenCalledWith({ title: useNuxtApp().$i18n.t('validation.api.incorrect_code'), color: 'error' })
    expect(wrapper.emitted('confirmLoginCode')).toBeUndefined()
    expect(useRouter().currentRoute.value.path).toBe(CONFIRM_PAGE())

    const alert = wrapper.findComponent({ name: 'UAlert' })
    await alert.find('button').trigger('click')
    expect(wrapper.text()).not.toContain(COPY.errorTitle)
  })

  it.each(['el', 'en'] as const)('says the sign-in has ended and links to start again (%s)', async (language) => {
    const { setLocale } = useNuxtApp().$i18n
    await setLocale(language)
    try {
      confirmLoginCode.mockRejectedValue(NOTHING_PENDING)
      const wrapper = await mountForm()

      await typeCode(wrapper, '482913')

      // The message is in a live region that was there before it spoke.
      expect(wrapper.findAll('[role="status"]').map(region => region.text()).join(' ')).toContain(ENDED[language].title)
      expect(wrapper.text()).not.toContain(COPY.errorTitle)
      const startAgain = wrapper.findAll('a').find(a => a.text() === ENDED[language].action)!
      expect(startAgain.attributes('href')).toBe(useLocalePath()('account-login'))
      expect(toastAdd).not.toHaveBeenCalled()
    }
    finally {
      await setLocale('el')
    }
  })

  it('ignores a second submit until the first one and its navigation are done', async () => {
    let answer!: (value: { status: number }) => void
    confirmLoginCode.mockReturnValue(new Promise((resolve) => {
      answer = resolve
    }))
    let arrive!: () => void
    const push = vi.spyOn(useRouter(), 'push').mockReturnValue(new Promise<undefined>((resolve) => {
      arrive = () => resolve(undefined)
    }))
    const wrapper = await mountForm()
    await typeCode(wrapper, '482913')

    await wrapper.get('form').trigger('submit')
    await flushPromises()
    answer({ status: 200 })
    await flushPromises()
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(confirmLoginCode).toHaveBeenCalledTimes(1)
    arrive()
    await flushPromises()
    push.mockRestore()
  })

  /** The first code stays on its way until the returned function refuses it. */
  function holdTheFirstCode() {
    let refuse!: () => void
    confirmLoginCode.mockReturnValueOnce(new Promise((_, reject) => {
      refuse = () => reject(INCORRECT_CODE)
    }))
    return async () => {
      refuse()
      await flushPromises()
    }
  }

  it('sends the corrected code once the typing rests, when the one on its way is refused', async () => {
    const refuse = holdTheFirstCode()
    const wrapper = await mountForm()
    await typeCode(wrapper, '000000')
    await typeCode(wrapper, '000001')
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })

    await refuse()
    expect(boxedCode(wrapper)).toBe('000001')
    await vi.advanceTimersByTimeAsync(1000)

    expect(confirmLoginCode.mock.calls).toEqual([[{ code: '000000' }], [{ code: '000001' }]])
  })

  it('sends nothing once the page is left, when the code on its way is then refused', async () => {
    const refuse = holdTheFirstCode()
    const wrapper = await mountForm()
    await typeCode(wrapper, '000000')
    await typeCode(wrapper, '000001')
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })

    wrapper.unmount()
    await refuse()
    await vi.advanceTimersByTimeAsync(1000)

    expect(confirmLoginCode.mock.calls).toEqual([[{ code: '000000' }]])
  })

  // Every key over a full box is a whole six-digit code.
  it('sends nothing half-typed while the shopper types over a code that is refused', async () => {
    const refuse = holdTheFirstCode()
    const wrapper = await mountForm()
    await typeInBoxes(wrapper, '000000')
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })

    await typeInBoxes(wrapper, '482')
    await refuse()
    for (const [index, digit] of [...'913'].entries()) {
      await vi.advanceTimersByTimeAsync(400)
      await typeInBoxes(wrapper, digit, 3 + index)
    }
    await vi.advanceTimersByTimeAsync(1000)

    expect(confirmLoginCode.mock.calls).toEqual([[{ code: '000000' }], [{ code: '482913' }]])
  })

  // Typing over a box left full made a new six-digit code with every key,
  // and allauth counts each try: three end the code.
  it('empties the boxes after a refusal, with the cursor in the first, and sends the next code once', async () => {
    confirmLoginCode.mockRejectedValueOnce(INCORRECT_CODE)
    const wrapper = await mountSuspended(C, { route: CONFIRM_PAGE(), attachTo: document.body })
    await typeInBoxes(wrapper, '000000')

    expect(boxedCode(wrapper)).toBe('')
    expect(document.activeElement).toBe(codeBoxes(wrapper)[0]!.element)

    await typeInBoxes(wrapper, '482913')

    expect(confirmLoginCode.mock.calls).toEqual([[{ code: '000000' }], [{ code: '482913' }]])
    wrapper.unmount()
  })

  it('never sends a refused code again, and says it is wrong', async () => {
    confirmLoginCode.mockRejectedValue(INCORRECT_CODE)
    const wrapper = await mountForm()
    await typeInBoxes(wrapper, '000000')
    await wrapper.findComponent({ name: 'UAlert' }).find('button').trigger('click')
    toastAdd.mockClear()

    await typeInBoxes(wrapper, '000000')

    expect(confirmLoginCode).toHaveBeenCalledTimes(1)
    expect(toastAdd).toHaveBeenCalledExactlyOnceWith({ title: useNuxtApp().$i18n.t('validation.api.incorrect_code'), color: 'error' })
    expect(wrapper.text()).toContain(COPY.errorTitle)
    expect(boxedCode(wrapper)).toBe('')
  })

  it('keeps the code when the request itself failed, for the button to send again', async () => {
    confirmLoginCode.mockRejectedValueOnce(Object.assign(new Error('Too Many Requests'), { status: 429 }))
    const wrapper = await mountForm()
    await typeInBoxes(wrapper, '482913')

    expect(boxedCode(wrapper)).toBe('482913')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(confirmLoginCode.mock.calls).toEqual([[{ code: '482913' }], [{ code: '482913' }]])
  })

  describe('past the daily limit of the address', () => {
    const LIMIT = {
      el: { title: 'Πολλοί λάθος κωδικοί για σήμερα', password: 'Σύνδεση με κωδικό πρόσβασης', reset: 'Ξέχασα τον κωδικό πρόσβασης' },
      en: { title: 'Too many wrong codes for today', password: 'Sign in with your password', reset: 'I forgot my password' },
    }

    it.each(['el', 'en'] as const)('says so with the other ways to sign in, and asks no more codes (%s)', async (language) => {
      const { setLocale } = useNuxtApp().$i18n
      await setLocale(language)
      try {
        confirmLoginCode.mockRejectedValue(makeDailyLimitError())
        const wrapper = await mountForm(`${CONFIRM_PAGE()}?next=/cart`)
        const region = () => wrapper.findAll('[role="status"]').map(each => each.text()).join(' ')
        expect(region()).not.toContain(LIMIT[language].title)

        await typeInBoxes(wrapper, '482913')

        expect(region()).toContain(LIMIT[language].title)
        const prefix = language === 'en' ? '/en' : ''
        const href = (text: string) => wrapper.findAll('a').find(a => a.text() === text)!.attributes('href')
        expect(href(LIMIT[language].password)).toBe(`${prefix}/account/login?next=/cart`)
        expect(href(LIMIT[language].reset)).toBe(`${prefix}/account/password/reset?next=/cart`)
        expect(codeBoxes(wrapper)).toHaveLength(0)
        expect(submitButton(wrapper).exists()).toBe(false)
        expect(wrapper.text()).not.toContain(COPY.errorTitle)
        expect(toastAdd).not.toHaveBeenCalled()
      }
      finally {
        await setLocale('el')
      }
    })

    // Webside's page has a link to ask for a code in place of the button.
    it.runIf(tree === 'default')('says so when the code cannot be sent again', async () => {
      resendLoginCode.mockRejectedValue(makeDailyLimitError())
      const wrapper = await mountForm()

      await wrapper.findAll('button').find(button => button.text() === 'Στείλε τον ξανά')!.trigger('click')
      await flushPromises()

      expect(wrapper.text()).toContain(LIMIT.el.title)
      expect(codeBoxes(wrapper)).toHaveLength(0)
      expect(toastAdd).not.toHaveBeenCalled()
    })
  })

  it('takes a pasted code in one go, spaces and all', async () => {
    const wrapper = await mountForm()

    await codeBoxes(wrapper)[0]!.trigger('paste', { clipboardData: { getData: () => '482 913' } })
    await flushPromises()

    expect(confirmLoginCode.mock.calls).toEqual([[{ code: '482913' }]])
  })

  // Chrome's autofill sets the one field's value and dispatches a plain
  // `Event`, with no `data`.
  it('takes an autofilled code in one go', async () => {
    const wrapper = await mountForm()

    await codeBoxes(wrapper)[0]!.setValue('482913')
    await flushPromises()

    expect(confirmLoginCode.mock.calls).toEqual([[{ code: '482913' }]])
  })

  it('takes down the ended message when the next try is answered differently', async () => {
    confirmLoginCode.mockRejectedValueOnce(NOTHING_PENDING)
    const wrapper = await mountForm()
    await typeCode(wrapper, '482913')
    expect(wrapper.text()).toContain(ENDED.el.title)

    confirmLoginCode.mockRejectedValueOnce(INCORRECT_CODE)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(confirmLoginCode).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain(COPY.errorTitle)
    expect(wrapper.text()).not.toContain(ENDED.el.title)
  })

  it('reports a failure when allauth asks for this same step again', async () => {
    confirmLoginCode.mockRejectedValue(SAME_STEP)
    const wrapper = await mountForm()

    await typeCode(wrapper, '482913')

    expect(navigateToMock).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain(COPY.errorTitle)
  })

  // The webside design keeps its link back to the request step; the default
  // sends the code again in place.
  it.runIf(tree === 'webside')('links back to request a new code', async () => {
    const wrapper = await mountForm()

    expect(wrapper.find(`a[href="${useLocalePath()('account-login-code')}"]`).exists()).toBe(true)
  })

  it.runIf(tree === 'default')('sends the code again in place instead of linking back', async () => {
    setTenant({ codeResendCooldownSeconds: undefined })
    const wrapper = await mountForm()

    expect(wrapper.find(`a[href="${useLocalePath()('account-login-code')}"]`).exists()).toBe(false)
    await wrapper.find('button:not([type="submit"])').trigger('click')
    await flushPromises()

    expect(resendLoginCode).toHaveBeenCalledTimes(1)
  })
})
