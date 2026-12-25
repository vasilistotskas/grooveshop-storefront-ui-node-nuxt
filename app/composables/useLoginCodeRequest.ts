import * as z from 'zod'
import type { FormSubmitEvent } from '#ui/types'

/**
 * Asking for a one-time sign-in code by email. Allauth accepts the request
 * and emails the code (`RequestLoginCodeView.post`,
 * `headless/account/views.py`), then signals the next step as a 401 with
 * `login_by_code` pending, which the app's fetch throws: that is success,
 * not a failure, so the shopper moves on to the confirm step
 * (`tryAdvanceToPendingFlow`) and is told the code is on its way
 * (`sent`). `onRequested` runs either way. A daily limit of the address is
 * `limit` (`AuthDailyLimit`), in place of the general error, and stays while
 * that address is sent again: nothing is asked about it. Another one is.
 */
export function useLoginCodeRequest(options: { sent: () => ToastInput, onRequested: () => void }) {
  const { requestLoginCode } = useAllAuthAuthentication()
  const toast = useToast()

  // Race-free reference for tryAdvanceToPendingFlow (see app/utils/auth.ts).
  const formPath = useRoute().path

  const address = useAuthAddress()
  const loading = ref(false)
  const hasError = ref(false)
  const limit = ref<DailyLimit>()

  const schema = z.object({ email: useAuthEmailSchema() })
  type Schema = z.output<typeof schema>

  const state = reactive<Partial<Schema>>({ email: undefined })

  useKeepTypedBeforeHydration(state)

  async function onSubmit(event: FormSubmitEvent<Schema>) {
    if (limit.value && event.data.email === address.value) return
    try {
      loading.value = true
      hasError.value = false
      limit.value = undefined
      address.value = event.data.email
      await requestLoginCode(event.data)

      toast.add(options.sent())
      options.onRequested()
    }
    catch (error) {
      if (await tryAdvanceToPendingFlow(error, { fromPath: formPath })) {
        toast.add(options.sent())
        options.onRequested()
        return
      }
      limit.value = dailyLimitOf(error)
      if (limit.value) return
      hasError.value = true
      handleAllAuthClientError(error)
    }
    finally {
      loading.value = false
    }
  }

  return { schema, state, loading, hasError, limit, onSubmit }
}
