import * as z from 'zod'
import type { FormSubmitEvent } from '#ui/types'

/**
 * Confirming the one-time sign-in code allauth mailed: the pin input's six
 * digits, sent by themselves as the sixth lands. A confirmed code signs the
 * shopper in and goes to the home page. A valid code on an account with
 * two-step verification does not finish the login: allauth consumes it and
 * answers 401 with `mfa_authenticate` pending, which is not an invalid
 * code, so the shopper moves on to the second-factor challenge. allauth's
 * 409 means nothing is pending: `ended` then says so (`AuthStepEnded`).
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

  const hasError = ref(false)
  const ended = ref(false)
  const submitting = ref(false)
  const code = ref<string[]>([])
  const codeString = computed(() => code.value.join(''))

  const schema = z.object({
    code: z.string()
      .min(1, t('validation.required'))
      .length(6, t('validation.code.length')),
  })
  type Schema = z.output<typeof schema>

  useKeepTypedBeforeHydration(reactive({ code }))

  async function onSubmit(event: FormSubmitEvent<Schema>) {
    // One at a time, until the navigation after it has finished: a second
    // one (Enter, the button) would find nothing pending and say the
    // sign-in has ended while it succeeds.
    if (submitting.value) return
    submitting.value = true
    try {
      hasError.value = false
      ended.value = false

      await confirmLoginCode({ code: event.data.code })

      toast.add(options.welcome())
      options.onConfirmed()

      await router.push(localePath('index'))
    }
    catch (error) {
      if (await tryAdvanceToPendingFlow(error, { fromPath: formPath })) return
      if (isConflictClientError(error)) {
        ended.value = true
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
    if (hasError.value && codeString.value.length === 6 && codeString.value !== event.data.code) {
      await onSubmit({ data: { code: codeString.value } } as FormSubmitEvent<Schema>)
    }
  }

  watch(codeString, (newCode) => {
    if (newCode.length === 6) {
      onSubmit({ data: { code: newCode } } as FormSubmitEvent<Schema>)
    }
  })

  return { code, codeString, hasError, ended, schema, onSubmit }
}
