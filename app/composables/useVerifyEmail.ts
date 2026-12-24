import * as z from 'zod'
import type { FormSubmitEvent } from '#ui/types'

/**
 * Confirming the email with the six-digit code allauth mailed
 * (`Storefront/Auth/VerifyEmail` and the tenants' own): the pin input's
 * digits, the form's schema, and the request, sent by itself as the sixth
 * digit lands. A confirmed address (allauth answers 200, or 401 when it
 * confirmed without signing the shopper in) toasts and goes to the
 * account. allauth's 409 means nothing is pending: `ended` then says so
 * (`AuthStepEnded`). Its `email_taken` means the code was right but the
 * address is another account's: `taken` says so (`AuthEmailTaken`).
 *
 * A signed-in shopper is verifying an address they added or resent from
 * their email addresses (`useEmailAddresses`, which keeps it in
 * `useAddedEmail`): `addsAddress` says so, and a confirmed one goes back
 * there. Django then makes it the account's email (`ACCOUNT_CHANGE_EMAIL`),
 * ends the shopper's other sessions and answers this one with a new access
 * token, which the proxy keeps (`processAllAuthSession`).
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

  const hasError = ref(false)
  const ended = ref(false)
  const taken = ref(false)
  const submitting = ref(false)
  const code = ref<string[]>([])
  const codeString = computed(() => code.value.join(''))

  const schema = z.object({
    key: z.string()
      .min(1, t('validation.required'))
      .length(6, options.lengthMessage()),
  })

  useKeepTypedBeforeHydration(reactive({ key: code }))

  async function verify(key: string): Promise<void> {
    // One at a time, until the navigation after it has finished: a second
    // one (Enter, the button) would find nothing pending and say the
    // sign-in has ended while it succeeds.
    if (submitting.value) return
    submitting.value = true
    try {
      hasError.value = false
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
        await router.push(localePath(addsAddress ? 'account-email' : 'account'))
      }
    }
    catch (error) {
      if (isConflictClientError(error)) {
        ended.value = true
        return
      }
      if (isAllAuthClientError(error) && isBadResponseError(error.data)
        && error.data.data.errors?.some(({ code }) => code === 'email_taken')) {
        taken.value = true
        return
      }
      // The page's alert is about the code: a refused request (throttled, no
      // answer) is the toast's alone.
      hasError.value = isRefusedStepClientError(error)
      handleAllAuthClientError(error)
    }
    finally {
      submitting.value = false
    }
    // A digit corrected while the refused code was on its way was dropped
    // by the guard above: the corrected code is sent now.
    if (hasError.value && codeString.value.length === 6 && codeString.value !== key) {
      await verify(codeString.value)
    }
  }

  const onSubmit = (event: FormSubmitEvent<z.output<typeof schema>>) => verify(event.data.key)

  watch(codeString, (newCode) => {
    if (newCode.length === 6) verify(newCode)
  })

  return { addsAddress, code, codeString, hasError, ended, taken, schema, onSubmit }
}
