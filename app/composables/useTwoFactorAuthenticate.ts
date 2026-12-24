import * as z from 'zod'

/**
 * Answering allauth's second-factor challenge (`mfa_authenticate`) with a
 * code from the authenticator app (six digits, `MFA_TOTP_DIGITS` in the
 * Django settings) or a recovery code (eight, allauth's
 * `MFA_RECOVERY_CODE_DIGITS` default, not overridden there), sent as
 * `useCodeEntry` sends every code.
 *
 * The digits go into `code` (the pin boxes); `recoveryInOneField` makes a
 * recovery code a single text field instead (`recoveryCode`). Where the
 * shopper is sent afterwards belongs to the auth plugin's `auth:change`
 * chain; a further pending step is followed (`tryAdvanceToPendingFlow`),
 * a wrong code keeps the same flow pending and shows `showError`.
 *
 * The component marks its input `ref="codeInput"`.
 * `onAuthenticated` runs once the shopper is through.
 */
export function useTwoFactorAuthenticate(options: {
  authenticatorType: MaybeRefOrGetter<AuthenticatorTypeValues>
  recoveryInOneField: boolean
  lengthMessage: (digits: number) => string
  success: () => ToastInput
  onAuthenticated?: () => void
}) {
  const { t } = useNuxtApp().$i18n
  const { twoFaAuthenticate } = useAllAuthAuthentication()
  const toast = useToast()
  const { session } = storeToRefs(useAuthStore())

  // Race-free reference for tryAdvanceToPendingFlow (see app/utils/auth.ts).
  const formPath = useRoute().path

  const isRecovery = computed(() => toValue(options.authenticatorType) === AuthenticatorType.RECOVERY_CODES)
  const codeLength = computed(() => isRecovery.value ? 8 : 6)

  const code = ref<string[]>([])
  const recoveryCode = ref('')
  // A pasted recovery code may bring white space with it.
  const codeString = computed(() =>
    options.recoveryInOneField && isRecovery.value ? recoveryCode.value.replace(/\s/g, '') : code.value.join(''),
  )

  // The recovery code's text field and the pin boxes are both named `code`.
  useKeepTypedBeforeHydration(reactive({ code: options.recoveryInOneField && isRecovery.value ? recoveryCode : code }))

  const schema = computed(() => z.object({
    code: z.string()
      .min(1, t('validation.required'))
      .length(codeLength.value, options.lengthMessage(codeLength.value)),
  }))

  /** Resolves `true` for a wrong code. */
  async function authenticate(value: string): Promise<boolean> {
    try {
      const response = await twoFaAuthenticate({ code: value })

      session.value = response?.data

      toast.add(options.success())
      options.onAuthenticated?.()
      return false
    }
    catch (error) {
      // A wrong code keeps the same mfa_authenticate flow pending (same
      // route), so tryAdvanceToPendingFlow returns false and the error shows.
      if (await tryAdvanceToPendingFlow(error, { fromPath: formPath })) return false
      handleAllAuthClientError(error)
      return isWrongCodeClientError(error)
    }
  }

  const { hasError: showError, submit: onSubmit } = useCodeEntry({
    value: () => codeString.value,
    clear: () => {
      code.value = []
      recoveryCode.value = ''
    },
    length: codeLength,
    send: authenticate,
    sendWhenFilled: true,
    mailed: false,
  })

  return { isRecovery, codeLength, code, recoveryCode, codeString, schema, showError, onSubmit }
}
