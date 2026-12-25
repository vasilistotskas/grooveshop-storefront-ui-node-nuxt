import * as z from 'zod'

/**
 * Confirming the one-time sign-in code allauth mailed: the pin input's six
 * digits, sent as `useCodeEntry` sends every code. A confirmed code signs the
 * shopper in and goes to the home page. A valid code on an account with
 * two-step verification does not finish the login: allauth consumes it and
 * answers 401 with `mfa_authenticate` pending, which is not an invalid
 * code, so the shopper moves on to the second-factor challenge. allauth's
 * 409 means nothing is pending: `ended` then says so (`AuthStepEnded`). A
 * daily limit of the address is `limit` (`AuthDailyLimit`), and no code is asked.
 * `onConfirmed` runs once the shopper is signed in.
 */
export function useLoginCodeConfirm(options: { welcome: () => ToastInput, onConfirmed: () => void }) {
  const { t } = useNuxtApp().$i18n
  const { confirmLoginCode } = useAllAuthAuthentication()
  const toast = useToast()
  const localePath = useLocalePath()
  const router = useRouter()

  // Race-free reference for tryAdvanceToPendingFlow (see app/utils/auth.ts).
  const formPath = router.currentRoute.value.path

  const ended = ref(false)
  const limit = ref<DailyLimit>()
  const code = ref<string[]>([])
  const codeString = computed(() => code.value.join(''))

  const schema = z.object({
    code: z.string()
      .min(1, t('validation.required'))
      .length(6, t('validation.code.length')),
  })
  useKeepTypedBeforeHydration(reactive({ code }))

  /** Resolves `true` for a wrong code. */
  async function confirm(value: string): Promise<boolean> {
    try {
      ended.value = false

      await confirmLoginCode({ code: value })

      toast.add(options.welcome())
      options.onConfirmed()

      await router.push(localePath('index'))
      return false
    }
    catch (error) {
      if (await tryAdvanceToPendingFlow(error, { fromPath: formPath })) return false
      if (isConflictClientError(error)) {
        ended.value = true
        return false
      }
      limit.value = dailyLimitOf(error)
      if (limit.value) return false
      // The page's alert is about the code: a request turned away unread
      // (throttled, too many tries, no answer) is the toast's alone. allauth
      // asking for this same step again says nothing in a toast, so the alert
      // says it, and the code stays.
      if (isAllAuthClientError(error) && isNotAuthenticatedResponseError(error.data)) hasError.value = true
      handleAllAuthClientError(error)
      return isWrongCodeClientError(error)
    }
  }

  const { hasError, submit: onSubmit } = useCodeEntry({
    value: () => codeString.value,
    clear: () => { code.value = [] },
    length: 6,
    send: confirm,
    sendWhenFilled: true,
    mailed: true,
  })

  return { code, codeString, hasError, ended, limit, schema, onSubmit }
}
