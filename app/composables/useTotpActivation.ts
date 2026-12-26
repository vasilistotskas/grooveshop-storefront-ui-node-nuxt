import DOMPurify from 'isomorphic-dompurify'

/**
 * Turning the authenticator app on: allauth's secret and its QR code
 * (`GET authenticators/totp/svg`, which allauth answers with a 404 that
 * carries the secret while no app is set up: `ManageTOTPView.get`,
 * `headless/mfa/views.py`; the shopper goes back to the Security page when the
 * request fails), the six digits typed from the app, and the activation.
 * `messages` is each drawing's own wording.
 *
 * The code is six digits, as allauth is configured to make them
 * (`MFA_TOTP_DIGITS`, the Django settings), sent as `useCodeEntry` sends
 * every code (`activate()`, and by itself on the sixth digit); `onActivated`
 * runs once the app is linked. The component marks its input
 * `ref="codeInput"`.
 */
export async function useTotpActivation(options: {
  messages: {
    copied: () => string
    activated: () => ToastInput
  }
  onActivated: () => void
}) {
  const nuxtApp = useNuxtApp()
  const { activateTotp, totpAuthenticatorStatus } = useAllAuthAccount()
  const toast = useToast()
  const localePath = useLocalePath()
  const { copy, isSupported } = useCopy()

  // A digit taken out leaves `undefined` in its box.
  const code = ref<(number | undefined)[]>([])
  const inPageScope = useSetupScope()

  const { submitting: loading, submit: activate } = useCodeEntry({
    value: () => code.value.join(''),
    clear: () => { code.value = [] },
    length: 6,
    send: async (value) => {
      try {
        await activateTotp({ code: value })
        toast.add(options.messages.activated())
        options.onActivated()
        await navigateTo(localePath('account-security'))
        return false
      }
      catch (failure) {
        handleAllAuthClientError(failure)
        return isWrongCodeClientError(failure)
      }
    },
    sendWhenFilled: true,
    mailed: false,
  })

  const { data, error, status } = await useAsyncData(
    'totpAuthenticatorStatus',
    () => totpAuthenticatorStatus(),
    {
      getCachedData(key) {
        return nuxtApp.payload.data[key] || nuxtApp.static.data[key]
      },
    },
  )

  // allauth answers 200 for a shopper who already has the app (the status of
  // it, nothing to enrol with), Django's own view 404 with the secret and the
  // QR code for one who has none.
  const setup = computed(() => data.value?.status === 404 ? data.value : undefined)
  const meta = computed(() => setup.value?.meta)
  const totpSecret = computed(() => meta.value?.secret ?? '')
  const totpSvg = computed(() =>
    meta.value ? DOMPurify.sanitize(meta.value.totp_svg ?? '', { USE_PROFILES: { svg: true } }) : '',
  )

  inPageScope(() => {
    watchEffect(async () => {
      if (error.value || data.value?.status === 200) {
        await navigateTo(localePath('account-security'))
      }
    })
  })

  const isCodeComplete = computed(() => code.value.join('').length === 6)

  async function copySecret() {
    if (await copy(totpSecret.value)) toast.add({ title: options.messages.copied(), color: 'success' })
  }

  return { status, isSupported, totpSecret, totpSvg, code, loading, isCodeComplete, copySecret, activate }
}
