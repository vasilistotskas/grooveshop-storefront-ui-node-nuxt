import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import VerifyEmail from '~/components/Storefront/Auth/VerifyEmail.vue'
import WebsideVerifyEmail from '~/components/variants/webside/Storefront/Auth/VerifyEmail.vue'
import { asProxiedError, makeBadResponse, makeDailyLimitError } from '~~/test/fixtures/allauth'
import { setTenant } from '~~/test/helpers/tenant'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { PUSH_KEY, fakePush, removeFakePush } from '~~/test/helpers/webPush'
import { trees } from '~~/test/helpers/trees'
import { fillBeforeHydration } from '~~/test/helpers/hydration'
import { boxedCode, codeBoxes, typeInBoxes } from '~~/test/helpers/codeBoxes'
import { ADDED_EMAIL_STATE } from '~/composables/useAddedEmail'
import { AUTH_ADDRESS_STATE } from '~/composables/useAuthAddress'

/**
 * Verifying a new account's email, or an address a signed-in shopper added,
 * with the emailed code (`useVerifyEmail`, shared by both trees): the code
 * form, sent by itself on the sixth digit, the resend, and "Wrong email?
 * Change it" (`useVerifyEmailChange`), which points the pending verification
 * at a corrected address (it is mailed a fresh code).
 */
const { emailVerify, resendEmailVerificationCode, addEmailAddress, toastAdd } = vi.hoisted(() => ({
  emailVerify: vi.fn((_body: { key: string }) => Promise.resolve({ status: 200 })),
  resendEmailVerificationCode: vi.fn(() => Promise.resolve({ status: 200 })),
  addEmailAddress: vi.fn((_body: { email: string }) => Promise.resolve({ status: 200, data: [] })),
  toastAdd: vi.fn(),
}))
mockNuxtImport('useAllAuthAuthentication', () => () => ({ emailVerify, resendEmailVerificationCode }))
mockNuxtImport('useAllAuthAccount', () => () => ({ addEmailAddress }))
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const session = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { loggedIn: ref(false), user: ref<{ id: number } | null>(null), session: ref({}), ready: ref(true) }
})
mockNuxtImport('useUserSession', () => () => ({
  ...session,
  error: ref(null),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))

const { headSpy } = vi.hoisted(() => ({ headSpy: vi.fn() }))
mockNuxtImport('useHead', original => (input: Parameters<typeof original>[0]) => {
  headSpy(input)
  return original(input)
})

/** Each tree's own `<i18n>` copy (el). */
const COPY = {
  default: {
    confirmed: 'Το email σου επιβεβαιώθηκε.',
    invalidCode: 'Ο κωδικός δεν είναι σωστός ή έχει λήξει.',
    title: 'Επιβεβαίωσε το email σου',
  },
  webside: {
    confirmed: 'Το email σας επιβεβαιώθηκε επιτυχώς!',
    invalidCode: 'Ο κωδικός που εισαγάγατε δεν είναι έγκυρος ή έχει λήξει.',
    title: 'Επιβεβαίωση Email',
  },
  changed: (email: string) => `Σου στείλαμε νέο κωδικό στο ${email}.`,
  changeLimit: 'Δεν μπορείς να αλλάξεις ξανά τη διεύθυνση. Ξεκίνα από την αρχή.',
  resendNow: 'Στείλε τον ξανά',
}

/** The lead over the code of an added address, in each language. */
const ADDED = {
  el: (email: string) => `Σου στείλαμε έναν κωδικό στο ${email}. Γράψε τον μέσα σε 5 λεπτά.`,
  en: (email: string) => `We sent a code to ${email}. Enter it within 5 minutes.`,
}

const TAKEN = asProxiedError({ status: 400 as const, errors: [{ code: 'email_taken', message: 'A user is already registered with this email address.', param: 'key' }] })

const ENDED = {
  el: { title: 'Αυτή η διαδικασία σύνδεσης έληξε', action: 'Ξεκίνα ξανά' },
  en: { title: 'This sign-in has ended', action: 'Start again' },
}

afterEach(() => {
  vi.useRealTimers()
  removeFakePush()
})

beforeEach(() => {
  session.loggedIn.value = false
  session.user.value = null
  clearNuxtState([ADDED_EMAIL_STATE, AUTH_ADDRESS_STATE])
  setTenant({ codeResendCooldownSeconds: undefined, availableLocales: ['el', 'en'] })
  emailVerify.mockResolvedValue({ status: 200 })
  addEmailAddress.mockResolvedValue({ status: 200, data: [] })
})

const changeToggle = (wrapper: VueWrapper) =>
  wrapper.findAll('button').find(button => button.text() === 'Άλλαξέ το')!

async function openChangeForm(wrapper: VueWrapper) {
  await changeToggle(wrapper).trigger('click')
  await flushPromises()
}

async function submitNewEmail(wrapper: VueWrapper, email: string) {
  await wrapper.find('input[type="email"]').setValue(email)
  await wrapper.find('form:has(input[type="email"])').trigger('submit')
  await flushPromises()
}

describe.each(trees(VerifyEmail, WebsideVerifyEmail))('$tree Storefront/Auth/VerifyEmail', ({ tree, C }) => {
  const mountPage = () => mountSuspended(C, { route: '/account/verify-email' })
  const typeCode = async (wrapper: VueWrapper, digits: string) => {
    await wrapper.findComponent({ name: 'UPinInput' }).setValue(digits.split(''))
    await flushPromises()
  }

  // The server's page takes input before its scripts run.
  it('keeps what was typed before the page was ready', async () => {
    const values = { key: '12345' }

    expect(await fillBeforeHydration(C, values)).toEqual(values)
  })

  it('titles the document', async () => {
    await mountPage()

    expect(headSpy.mock.calls.map(([input]) => toValue(input.title))).toContain(COPY[tree].title)
  })

  it('confirms the email as soon as the sixth digit is typed', async () => {
    const wrapper = await mountPage()

    await typeCode(wrapper, '482913')

    expect(emailVerify).toHaveBeenCalledWith({ key: '482913' })
  })

  it('waits for all six digits', async () => {
    const wrapper = await mountPage()

    await typeCode(wrapper, '48291')

    expect(emailVerify).not.toHaveBeenCalled()
  })

  it('toasts the confirmation and goes to the account', async () => {
    const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
    const wrapper = await mountPage()

    await typeCode(wrapper, '482913')

    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({
      title: useNuxtApp().$i18n.t('auth.email.verified'),
      description: COPY[tree].confirmed,
      color: 'success',
    }))
    expect(push).toHaveBeenCalledExactlyOnceWith(useLocalePath()('account'))
  })

  it('counts allauth\'s 401 (confirmed, but no pending session) as confirmed', async () => {
    const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
    emailVerify.mockResolvedValue({ status: 401 })
    const wrapper = await mountPage()

    await typeCode(wrapper, '482913')

    expect(push).toHaveBeenCalledExactlyOnceWith(useLocalePath()('account'))
  })

  it('says the code is not valid when allauth refuses it, and stays', async () => {
    const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
    emailVerify.mockRejectedValue(asProxiedError({ status: 400 as const, errors: [{ code: 'incorrect_code', message: 'Incorrect code.', param: 'key' }] }))
    const wrapper = await mountPage()

    await typeCode(wrapper, '482913')

    expect(wrapper.text()).toContain(COPY[tree].invalidCode)
    expect(push).not.toHaveBeenCalled()
  })

  // Staging, 2026-12-24: one wrong code, typed over in the full boxes, sent a
  // code with every key and spent all three of allauth's tries.
  it('empties the boxes after a refusal, with the cursor in the first, and sends the next code once', async () => {
    vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
    emailVerify.mockRejectedValueOnce(asProxiedError({ status: 400 as const, errors: [{ code: 'incorrect_code', message: 'Incorrect code.', param: 'key' }] }))
    const wrapper = await mountSuspended(C, { route: '/account/verify-email', attachTo: document.body })
    await typeInBoxes(wrapper, '000000')

    expect(boxedCode(wrapper)).toBe('')
    expect(document.activeElement).toBe(codeBoxes(wrapper)[0]!.element)

    await typeInBoxes(wrapper, '482913')

    expect(emailVerify.mock.calls).toEqual([[{ key: '000000' }], [{ key: '482913' }]])
    wrapper.unmount()
  })

  it.each(['el', 'en'] as const)('says the sign-in has ended and links to start again (%s)', async (language) => {
    const { setLocale } = useNuxtApp().$i18n
    await setLocale(language)
    try {
      // allauth's 409: no verification is pending any more.
      emailVerify.mockRejectedValue(asProxiedError({ status: 409 as const }))
      const wrapper = await mountSuspended(C, { route: useLocalePath()('account-verify-email') })

      await typeCode(wrapper, '482913')

      // The message is in a live region that was there before it spoke.
      expect(wrapper.findAll('[role="status"]').map(region => region.text()).join(' ')).toContain(ENDED[language].title)
      expect(wrapper.text()).not.toContain(COPY[tree].invalidCode)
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
    emailVerify.mockReturnValue(new Promise((resolve) => {
      answer = resolve
    }))
    let arrive!: () => void
    const push = vi.spyOn(useRouter(), 'push').mockReturnValue(new Promise<undefined>((resolve) => {
      arrive = () => resolve(undefined)
    }))
    const wrapper = await mountPage()
    await typeCode(wrapper, '482913')

    await wrapper.get('form').trigger('submit')
    await flushPromises()
    answer({ status: 200 })
    await flushPromises()
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(emailVerify).toHaveBeenCalledTimes(1)
    arrive()
    await flushPromises()
    push.mockRestore()
  })

  it('sends the corrected code when the one on its way is refused', async () => {
    let refuse!: (error: unknown) => void
    emailVerify.mockReturnValueOnce(new Promise((_, reject) => {
      refuse = reject
    }))
    const wrapper = await mountPage()
    await typeCode(wrapper, '000000')
    await typeCode(wrapper, '000001')
    expect(emailVerify).toHaveBeenCalledTimes(1)

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    refuse(asProxiedError({ status: 400 as const, errors: [{ code: 'incorrect_code', message: 'Incorrect code.', param: 'key' }] }))
    await flushPromises()
    await vi.advanceTimersByTimeAsync(1000)

    expect(emailVerify.mock.calls).toEqual([[{ key: '000000' }], [{ key: '000001' }]])
  })

  it('takes down the ended message when the next try is answered differently', async () => {
    emailVerify.mockRejectedValueOnce(asProxiedError({ status: 409 as const }))
    const wrapper = await mountPage()
    await typeCode(wrapper, '482913')
    expect(wrapper.text()).toContain(ENDED.el.title)

    emailVerify.mockRejectedValueOnce(asProxiedError({ status: 400 as const, errors: [{ code: 'incorrect_code', message: 'Incorrect code.', param: 'key' }] }))
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(emailVerify).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain(COPY[tree].invalidCode)
    expect(wrapper.text()).not.toContain(ENDED.el.title)
  })

  it('sends the code again in place, through the verification resend', async () => {
    const wrapper = await mountPage()

    await wrapper.findAll('button').find(button => button.text() === COPY.resendNow)!.trigger('click')
    await flushPromises()

    expect(resendEmailVerificationCode).toHaveBeenCalledTimes(1)
  })

  it.each(['a code', 'a resend'])('asks no more codes once %s says that those of the day are used up, until the address is changed', async (from) => {
    const warn = vi.spyOn(console, 'warn')
    emailVerify.mockRejectedValue(makeDailyLimitError())
    resendEmailVerificationCode.mockRejectedValue(makeDailyLimitError())
    const wrapper = await mountPage()

    if (from === 'a code') await typeCode(wrapper, '482913')
    else await wrapper.findAll('button').find(button => button.text() === COPY.resendNow)!.trigger('click')
    await flushPromises()

    const title = 'Πολλοί λάθος κωδικοί για σήμερα'
    expect(wrapper.findAll('[role="status"]').map(region => region.text()).join(' ')).toContain(title)
    expect(codeBoxes(wrapper)).toHaveLength(0)
    expect(wrapper.findAll('button').some(button => button.text() === COPY.resendNow)).toBe(false)
    expect(toastAdd).not.toHaveBeenCalled()
    // Nothing else on the page asks for the code.
    expect(wrapper.text()).not.toContain('μέσα σε 5 λεπτά')
    expect(wrapper.text()).not.toContain('Δεν ήρθε κωδικός;')

    await openChangeForm(wrapper)
    await submitNewEmail(wrapper, 'right@example.com')

    expect(wrapper.text()).not.toContain(title)
    expect(wrapper.text()).toContain('μέσα σε 5 λεπτά')
    expect(codeBoxes(wrapper)).toHaveLength(6)
    // The form comes back beside the resend control, which starts over under a new key: the two must not share one.
    expect(warn.mock.calls.filter(([text]) => String(text).includes('Duplicate keys'))).toEqual([])
  })

  it.each(['a code', 'a resend'])('leaves out a limit answered to %s after the address was changed', async (from) => {
    let refuse!: () => void
    const late = () => new Promise<never>((_, reject) => {
      refuse = () => reject(makeDailyLimitError(from === 'a code' ? 'code_attempts_used_up' : 'sign_up_mails_used_up'))
    })
    emailVerify.mockImplementationOnce(late)
    resendEmailVerificationCode.mockImplementationOnce(late)
    const wrapper = await mountPage()
    if (from === 'a code') await typeCode(wrapper, '482913')
    else await wrapper.findAll('button').find(button => button.text() === COPY.resendNow)!.trigger('click')
    await openChangeForm(wrapper)
    await submitNewEmail(wrapper, 'right@example.com')

    refuse()
    await flushPromises()

    expect(wrapper.text()).not.toContain('για σήμερα')
    expect(codeBoxes(wrapper)).toHaveLength(6)
    expect(wrapper.findAll('button').some(button => button.text() === COPY.resendNow)).toBe(true)
  })

  it('sends the code of a corrected address, though the one before it was refused with the same digits', async () => {
    emailVerify.mockRejectedValueOnce(asProxiedError(makeBadResponse({ code: 'incorrect_code', param: 'key', message: 'Incorrect code.' })))
    const wrapper = await mountPage()
    await typeCode(wrapper, '482913')
    await openChangeForm(wrapper)
    await submitNewEmail(wrapper, 'right@example.com')

    await typeCode(wrapper, '482913')

    expect(emailVerify).toHaveBeenCalledTimes(2)
    expect(toastAdd).toHaveBeenLastCalledWith(expect.objectContaining({ color: 'success' }))
  })

  it('still takes the last code when no more can be mailed today', async () => {
    const title = 'Πολλά email για σήμερα'
    resendEmailVerificationCode.mockRejectedValue(makeDailyLimitError('sign_up_mails_used_up'))
    emailVerify.mockRejectedValueOnce(asProxiedError(makeBadResponse({ code: 'incorrect_code', param: 'key', message: 'Incorrect code.' })))
    const wrapper = await mountPage()
    await wrapper.findAll('button').find(button => button.text() === COPY.resendNow)!.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain(title)
    expect(wrapper.text()).toContain('μέσα σε 5 λεπτά')
    const resends = () => wrapper.findAll('button').some(button => button.text() === COPY.resendNow)
    expect(resends()).toBe(false)

    // A wrong one does not bring back what cannot be done.
    await typeCode(wrapper, '111111')
    expect(wrapper.text()).toContain(title)
    expect(resends()).toBe(false)

    await typeCode(wrapper, '482913')
    expect(emailVerify).toHaveBeenLastCalledWith({ key: '482913' })
    expect(toastAdd).toHaveBeenLastCalledWith(expect.objectContaining({ color: 'success' }))
  })

  it('tells a new customer to keep the page open, and where to look without a code', async () => {
    const wrapper = await mountPage()

    expect(wrapper.text()).toContain('Κράτησε αυτή τη σελίδα ανοιχτή.')
    expect(wrapper.text()).toContain('Διάβασε το email που σου στείλαμε')
  })

  // allauth's `email_taken`: the code is right, the address another account's.
  it('says the address belongs to another account, not that the code is wrong', async () => {
    session.loggedIn.value = true
    emailVerify.mockRejectedValue(TAKEN)
    const wrapper = await mountPage()

    await typeCode(wrapper, '482913')

    expect(wrapper.text()).toContain('Αυτή η διεύθυνση ανήκει σε άλλον λογαριασμό')
    expect(wrapper.text()).not.toContain(COPY[tree].invalidCode)
    expect(toastAdd).not.toHaveBeenCalled()
  })

  // Another address: the default page's own form, webside's email addresses.
  it.runIf(tree === 'default')('offers the change form for another address', async () => {
    emailVerify.mockRejectedValue(TAKEN)
    const wrapper = await mountPage()
    await typeCode(wrapper, '482913')

    await wrapper.findAll('button').find(button => button.text() === 'Άλλη διεύθυνση')!.trigger('click')
    await flushPromises()

    expect(wrapper.find('input[type="email"]').exists()).toBe(true)
  })

  it.runIf(tree === 'webside')('links a signed-in shopper to their email addresses for another', async () => {
    session.loggedIn.value = true
    emailVerify.mockRejectedValue(TAKEN)
    const wrapper = await mountPage()

    await typeCode(wrapper, '482913')

    const link = wrapper.findAll('a').find(a => a.text() === 'Άλλη διεύθυνση')!
    expect(link.attributes('href')).toBe(useLocalePath()('account-email'))
  })

  describe('for a signed-in shopper verifying an added address', () => {
    beforeEach(() => {
      session.loggedIn.value = true
      useAddedEmail().value = 'new@example.com'
    })

    it.each(['el', 'en'] as const)('names the address and how long its code lasts (%s)', async (language) => {
      const { setLocale } = useNuxtApp().$i18n
      await setLocale(language)
      try {
        const wrapper = await mountSuspended(C, { route: useLocalePath()('account-verify-email') })

        expect(wrapper.text()).toContain(ADDED[language]('new@example.com'))
      }
      finally {
        await setLocale('el')
      }
    })

    it('says only that it is the new address when this tab asked no code for one', async () => {
      useAddedEmail().value = ''
      // A sign-in step's address is not the one the code went to.
      useAuthAddress().value = 'other@example.com'

      const wrapper = await mountPage()

      expect(wrapper.text()).toContain('στη νέα διεύθυνση')
      expect(wrapper.text()).not.toContain('other@example.com')
    })

    it('goes back to the email addresses once confirmed', async () => {
      const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
      const wrapper = await mountPage()

      await typeCode(wrapper, '482913')

      expect(push).toHaveBeenCalledExactlyOnceWith(useLocalePath()('account-email'))
      expect(useAddedEmail().value).toBe('')
    })

    // Django keeps this sign-in's device, and one it removed stays removed.
    it('sends this browser\'s subscription nowhere once the new address is confirmed', async () => {
      vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
      fakePush().seed()
      setTenant({ vapidPublicKey: PUSH_KEY, features: { ...validTenantConfig('test.local').features, webPush: true } })
      const wrapper = await mountPage()

      await typeCode(wrapper, '482913')

      expect(emailVerify).toHaveBeenCalledOnce()
      expect(api.callsTo('/api/notification/push/subscribe')).toEqual([])
    })

    // allauth's 409: the code expired, or its attempts are spent.
    it('says the code expired and links to the email addresses', async () => {
      emailVerify.mockRejectedValue(asProxiedError({ status: 409 as const }))
      const wrapper = await mountPage()

      await typeCode(wrapper, '482913')

      expect(wrapper.text()).toContain('Ο κωδικός έληξε')
      // The pending address is gone with the code: it is added again.
      expect(wrapper.text()).toContain('Άλλαξε ξανά το email σου για να λάβεις νέο κωδικό.')
      expect(wrapper.text()).not.toContain(ENDED.el.title)
      const link = wrapper.findAll('a').find(a => a.text() === 'Διευθύνσεις email')!
      expect(link.attributes('href')).toBe(useLocalePath()('account-email'))
    })

    it('goes back to the email addresses when no new code can be sent', async () => {
      const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
      resendEmailVerificationCode.mockRejectedValue(asProxiedError({ status: 409 as const }))
      const wrapper = await mountPage()

      await wrapper.findAll('button').find(button => button.text() === COPY.resendNow)!.trigger('click')
      await flushPromises()

      expect(push).toHaveBeenCalledExactlyOnceWith(useLocalePath()('account-email'))
      expect(toastAdd).toHaveBeenCalledExactlyOnceWith({ title: 'Δεν μπορούμε να στείλουμε άλλον κωδικό. Άλλαξε ξανά το email σου.', color: 'warning' })
    })

    // The ended or taken address is not the corrected one's.
    it.each([
      ['ended', asProxiedError({ status: 409 as const }), 'Ο κωδικός έληξε'],
      ['taken', TAKEN, 'Αυτή η διεύθυνση ανήκει σε άλλον λογαριασμό'],
    ])('takes the %s message down once the address is changed', async (_case, refusal, message) => {
      emailVerify.mockRejectedValue(refusal)
      const wrapper = await mountPage()
      await typeCode(wrapper, '482913')
      expect(wrapper.text()).toContain(message)

      await openChangeForm(wrapper)
      await submitNewEmail(wrapper, 'fixed@example.com')

      expect(wrapper.text()).not.toContain(message)
    })

    it('writes nothing for a change answered after the shopper signed out', async () => {
      session.user.value = { id: 5 }
      let answer!: () => void
      addEmailAddress.mockReturnValueOnce(new Promise((resolve) => {
        answer = () => resolve({ status: 200, data: [] })
      }))
      const wrapper = await mountPage()
      await openChangeForm(wrapper)
      await submitNewEmail(wrapper, 'fixed@example.com')

      session.user.value = null
      answer()
      await flushPromises()

      expect(useAddedEmail().value).toBe('new@example.com')
      expect(useAuthAddress().value).toBe('')
      expect(toastAdd).not.toHaveBeenCalled()
    })

    it('names the corrected address, leaving the sign-in forms\' one alone', async () => {
      const wrapper = await mountPage()

      await openChangeForm(wrapper)
      await submitNewEmail(wrapper, 'fixed@example.com')

      expect(useAddedEmail().value).toBe('fixed@example.com')
      expect(useAuthAddress().value).toBe('')
    })
  })

  describe('the wrong-email form', () => {
    it('keeps the correction form closed until asked', async () => {
      const wrapper = await mountPage()

      expect(wrapper.find('input[type="email"]').exists()).toBe(false)

      await openChangeForm(wrapper)

      expect(wrapper.find('input[type="email"]').exists()).toBe(true)
    })

    it('remembers the corrected address, to start again with if the step ends', async () => {
      const wrapper = await mountPage()
      await openChangeForm(wrapper)

      await submitNewEmail(wrapper, 'right@example.com')

      expect(useAuthAddress().value).toBe('right@example.com')
      useAuthAddress().value = ''
    })

    it('points the verification at the corrected address, clears the digits and closes the form', async () => {
      const wrapper = await mountPage()
      await wrapper.findComponent({ name: 'UPinInput' }).setValue(['1', '2'])
      await openChangeForm(wrapper)

      await submitNewEmail(wrapper, 'right@example.com')

      expect(addEmailAddress).toHaveBeenCalledWith({ email: 'right@example.com' })
      expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({
        title: COPY.changed('right@example.com'),
        color: 'success',
      }))
      expect(wrapper.find('input[type="email"]').exists()).toBe(false)
      expect(wrapper.findComponent({ name: 'UPinInput' }).props('modelValue')).toEqual([])
    })

    it('starts the resend wait over, since the corrected address was just mailed a code', async () => {
      vi.useFakeTimers()
      try {
        setTenant({ codeResendCooldownSeconds: 30 })
        const wrapper = await mountPage()
        await vi.advanceTimersByTimeAsync(30_000)
        const resendButton = () => wrapper.findAll('button').find(button => button.text().includes('0:') || button.text() === COPY.resendNow)!
        expect(resendButton().text()).toBe(COPY.resendNow)
        await openChangeForm(wrapper)

        await submitNewEmail(wrapper, 'right@example.com')

        expect(resendButton().text()).toBe('Νέα αποστολή σε 0:30')
      }
      finally {
        vi.useRealTimers()
      }
    })

    it('refuses an address that is not an email before asking allauth', async () => {
      const wrapper = await mountPage()
      await openChangeForm(wrapper)

      await submitNewEmail(wrapper, 'not-an-email')

      expect(addEmailAddress).not.toHaveBeenCalled()
    })

    it('says so, and keeps the form, once the changes allowed are spent', async () => {
      addEmailAddress.mockRejectedValue(asProxiedError({ status: 409 as const }))
      const wrapper = await mountPage()
      await openChangeForm(wrapper)

      await submitNewEmail(wrapper, 'right@example.com')

      expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ title: COPY.changeLimit, color: 'warning' }))
      expect(wrapper.find('input[type="email"]').exists()).toBe(true)
    })
  })
})
