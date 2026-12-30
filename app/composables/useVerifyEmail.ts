import * as z from 'zod'

/**
 * Confirming the email with the six-digit code allauth mailed
 * (`Storefront/Auth/VerifyEmail` and the tenants' own): the pin input's
 * digits, the form's schema, and the request, sent as `useCodeEntry` sends
 * every code. A confirmed address (allauth answers 200, or 401 when it
 * confirmed without signing the shopper in) toasts and goes to the
 * account. allauth's 409 means nothing is pending: `ended` then says so
 * (`AuthStepEnded`). Its `email_taken` means the code was right but the
 * address is another account's: `taken` says so (`AuthEmailTaken`). A daily
 * limit of the address is `limit` (`AuthDailyLimit`): past the one on wrong
 * codes none is asked (`codesUsedUp`), past the one on emails the last code
 * still works and only a new one cannot be sent.
 *
 * A signed-in shopper is verifying an address they added or resent from
 * their email addresses (`useEmailAddresses`, which keeps it in
 * `useAddedEmail`): `addsAddress` says so, and a confirmed one goes back
 * there. Django then makes it the account's email (`ACCOUNT_CHANGE_EMAIL`),
 * ends the shopper's other sessions and answers this one with a new access
 * token, which the proxy keeps (`processAllAuthSession`).
 *
 * `startOver` is for a corrected address, which has a code of its own: what is
 * answered after it about the one before is left out. `corrections` counts them,
 * the `key` of a page's `AuthResendCode`.
 *
 * `lengthMessage` is the "the code has six digits" sentence and
 * `successDescription` the success toast's line, each in the drawing's own
 * words; `successIcon` dresses that toast.
 */
export function useVerifyEmail(options: {
  lengthMessage: () => string
  successDescription: () => string
  successIcon?: string
}) {
  const { emailVerify } = useAllAuthAuthentication()
  const { t } = useNuxtApp().$i18n
  const toast = useToast()
  const localePath = useLocalePath()
  const router = useRouter()
  // Read once: a confirmed sign-up signs the shopper in.
  const addsAddress = useUserSession().loggedIn.value
  const added = useAddedEmail()
  const { resend: resendPushSubscription } = useWebPush()

  const ended = ref(false)
  const taken = ref(false)
  const limit = ref<DailyLimit>()
  const codesUsedUp = computed(() => limit.value === 'code_attempts_used_up')
  const corrections = ref(0)
  const code = ref<string[]>([])
  const codeString = computed(() => code.value.join(''))

  const schema = z.object({
    key: z.string()
      .min(1, t('validation.required'))
      .length(6, options.lengthMessage()),
  })

  useKeepTypedBeforeHydration(reactive({ key: code }))

  /** Resolves `true` for a wrong code. */
  async function verify(key: string): Promise<boolean> {
    const asked = corrections.value
    try {
      ended.value = false
      taken.value = false

      const data = await emailVerify({ key })

      if (data && [200, 401].includes(data.status)) {
        toast.add({
          title: t('auth.email.verified'),
          description: options.successDescription(),
          color: 'success',
          icon: options.successIcon,
        })

        added.value = ''
        // The account's email has changed, so Django has removed every device
        // from its notices; this one's session goes on.
        if (addsAddress && data.status === 200) void resendPushSubscription()
        await router.push(localePath(addsAddress ? 'account-email' : 'account'))
      }
      return false
    }
    catch (error) {
      if (corrections.value !== asked) return false
      if (isConflictClientError(error)) {
        ended.value = true
        return false
      }
      if (isAllAuthClientError(error) && isBadResponseError(error.data)
        && error.data.data.errors?.some(({ code }) => code === 'email_taken')) {
        taken.value = true
        return false
      }
      const reached = dailyLimitOf(error)
      if (reached) {
        limit.value = reached
        return false
      }
      // The page's alert is about the code: a request turned away unread
      // (throttled, too many tries, no answer) is the toast's alone.
      handleAllAuthClientError(error)
      return isWrongCodeClientError(error)
    }
  }

  const { hasError, submit: onSubmit, forget } = useCodeEntry({
    value: () => codeString.value,
    clear: () => { code.value = [] },
    length: 6,
    send: verify,
    sendWhenFilled: true,
    mailed: true,
  })

  function startOver(): void {
    corrections.value++
    forget()
    ended.value = false
    taken.value = false
    limit.value = undefined
  }

  return { addsAddress, code, codeString, hasError, ended, taken, limit, codesUsedUp, corrections, schema, onSubmit, startOver }
}
