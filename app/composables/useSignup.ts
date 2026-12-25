import * as z from 'zod'

/**
 * Making an account with an email and a password. The password rules are
 * Django's `MinimumLengthValidator` (8, its default) and
 * `NumericPasswordValidator` (`AUTH_PASSWORD_VALIDATORS` in the Django
 * settings); the common-password and similarity checks answer from the
 * server. The numeric test is ASCII digits only, narrower than Python's
 * `str.isdigit`, so it never blocks a password the server would accept.
 *
 * `messages` is each drawing's own wording of the email and minimum-length
 * lines; the forms build their schema from `email` and `password`, adding
 * what only they ask for (a second password box, the terms). `signup` asks
 * for the account; one that needs the email confirmed answers with a pending
 * flow, and Django makes the account when the code is entered there.
 * `onCreated` runs either way, before the shopper is sent to it.
 *
 * `marketingOptOut` is the refusal box (`MarketingOptOut`), which the
 * drawing binds: it goes in the sign-up request itself.
 */
export function useSignup(options: {
  messages: { email: () => string, minimum: (min: number) => string }
  onCreated?: (email: string) => Promise<void>
}) {
  const { t } = useNuxtApp().$i18n
  const { signup: requestSignup } = useAllAuthAuthentication()
  const toast = useToast()

  // Race-free reference for tryAdvanceToPendingFlow (see app/utils/auth.ts).
  const formPath = useRoute().path

  const email = z.email({
    error: issue => issue.input === undefined ? t('validation.required') : options.messages.email(),
  })

  const password = z.string({
    error: issue => issue.input === undefined
      ? t('validation.required')
      : undefined,
  }).min(8, {
    error: issue => options.messages.minimum(Number(issue.minimum)),
  }).refine(value => !/^\d+$/.test(value), {
    error: t('validation.password.entirely_numeric'),
  })

  const isSubmitting = ref(false)
  const address = useAuthAddress()
  const { marketingOptOut } = useMarketingOptOut()

  async function signup(values: { email: string, password: string }) {
    isSubmitting.value = true
    address.value = values.email
    try {
      await requestSignup({
        email: values.email,
        password: values.password,
        marketing_opt_out: marketingOptOut.value,
      })
      await options.onCreated?.(values.email)
      toast.add({ title: t('auth.signup.success'), color: 'success' })
    }
    catch (error) {
      if (pendingFlowRouteNameFromError(error)) {
        await options.onCreated?.(values.email)
      }
      if (await tryAdvanceToPendingFlow(error, { fromPath: formPath })) return
      handleAllAuthClientError(error)
    }
    finally {
      isSubmitting.value = false
    }
  }

  return { email, password, marketingOptOut, isSubmitting, signup }
}
