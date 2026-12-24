/**
 * Confirming a security change with a code from the authenticator app or
 * a recovery code (allauth's `mfa_reauthenticate` step): the `send` the
 * caller gives `useCodeEntry`. It toasts `success`, and resolves `true` for
 * a code allauth refused. Where the shopper goes next is the auth plugin's
 * `auth:change` chain.
 */
export function useCodeReauthentication(success: () => ToastInput) {
  const { twoFaReauthenticate } = useAllAuthAuthentication()
  const toast = useToast()

  return async (code: string): Promise<boolean> => {
    try {
      await twoFaReauthenticate({ code })
      toast.add(success())
      return false
    }
    catch (error) {
      handleAllAuthClientError(error)
      return isRefusedStepClientError(error)
    }
  }
}
