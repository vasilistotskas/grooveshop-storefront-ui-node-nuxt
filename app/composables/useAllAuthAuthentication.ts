import { resolveURL, withQuery } from 'ufo'

export default function () {
  const authChange = useAuthChange()
  const API_BASE_URL = ALLAUTH_AUTH_URL
  const metaPixel = useMetaPixel()
  // The decision rule every tracker gate uses: ids alone may outlive a
  // decision the banner no longer counts.
  const adConsent = useConsentGranted('ad_storage')
  const signupMetaEventId = useState<string | null>(SIGNUP_META_EVENT_ID_STATE, () => null)

  /**
   * Mints the Meta CompleteRegistration event id for a request that may create
   * an account, keeps it for the auth plugin to reuse when Django answers
   * `meta.signed_up`, and sends it to Django when advertising consent is
   * granted so the browser and server legs share one id.
   */
  function metaSignupHeaders(): Record<string, string> {
    const eventId = metaPixel.newEventId()
    signupMetaEventId.value = eventId
    return adConsent.value ? { [META_EVENT_ID_HEADER]: eventId } : {}
  }
  async function getSession() {
    return $api(`${API_BASE_URL}/session`, {
      method: 'GET',
      headers: useRequestHeaders(),
      ...authChange(),
    })
  }

  /**
   * allauth answers a login or signup with 409 when this browser is still
   * signed in, e.g. after the storefront lost its copy of the user. The
   * credentials just typed decide who signs in, so the old session is
   * ended and the request sent once more. Continuing the old session
   * instead would put whoever typed them into the previous user's
   * account on a shared computer.
   */
  async function asFreshSignIn<T>(send: () => Promise<T>) {
    try {
      return await send()
    }
    catch (error) {
      if (!isConflictClientError(error)) throw error
      // allauth answers a successful sign-out with 401 (no user left),
      // so the outcome is decided by the retry below, not by this call.
      await $api(`${API_BASE_URL}/session`, {
        method: 'DELETE',
        headers: useRequestHeaders(),
      }).catch(() => undefined)
      return send()
    }
  }

  async function deleteSession({ explicit = false }: { explicit?: boolean } = {}) {
    return $api(`${API_BASE_URL}/session`, {
      method: 'DELETE',
      headers: useRequestHeaders(),
      ...authChange({ explicit }),
    })
  }

  async function login(body: AllAuthRequestLogin) {
    return asFreshSignIn(() => $api(`${API_BASE_URL}/login`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    }))
  }

  async function signup(body: AllAuthRequestSignup) {
    const metaHeaders = metaSignupHeaders()
    return asFreshSignIn(() => $api(`${API_BASE_URL}/signup`, {
      method: 'POST',
      headers: {
        ...useRequestHeaders(),
        ...metaHeaders,
      },
      body,
      ...authChange(),
    }))
  }

  async function getEmailVerify(key: string) {
    return $api(`${API_BASE_URL}/email/verify`, {
      method: 'GET',
      headers: {
        ...useRequestHeaders(),
        'X-Email-Verification-Key': key,
      },
      ...authChange(),
    })
  }

  async function emailVerify(body: AllAuthRequestVerifyEmail) {
    return $api(`${API_BASE_URL}/email/verify`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  async function reauthenticate(body: AllAuthRequestReauthenticate) {
    return $api(`${API_BASE_URL}/reauthenticate`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  async function passwordRequest(body: AllAuthRequestRequestPassword) {
    return $api(`${API_BASE_URL}/password/request`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  async function getPasswordReset(key: string) {
    return $api(`${API_BASE_URL}/password/reset`, {
      method: 'GET',
      headers: {
        ...useRequestHeaders(),
        'X-Password-Reset-Key': key,
      },
      ...authChange(),
    })
  }

  async function passwordReset(body: AllAuthRequestResetPassword) {
    return $api(`${API_BASE_URL}/password/reset`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  function providerRedirect(provider: AllAuthProvider, process: 'login' | 'connect' = 'login'): void {
    if (import.meta.client) {
      const route = useRoute()

      const returnToPath = route.query.redirect?.toString()

      let redirectUrl = resolveURL('/auth', provider.id)

      redirectUrl = withQuery(redirectUrl, { redirect: returnToPath, process })

      window.location.replace(redirectUrl)
    }
  }

  async function providerToken(body: AllAuthRequestProviderToken) {
    return $api(`${API_BASE_URL}/provider/token`, {
      method: 'POST',
      headers: {
        ...useRequestHeaders(),
        ...(body.process === 'login' ? metaSignupHeaders() : {}),
      },
      body,
      ...authChange(),
    })
  }

  async function providerSignup(body: AllAuthRequestProviderSignup) {
    return $api(`${API_BASE_URL}/provider/signup`, {
      method: 'POST',
      headers: {
        ...useRequestHeaders(),
        ...metaSignupHeaders(),
      },
      body,
      ...authChange(),
    })
  }

  async function twoFaAuthenticate(body: AllAuthRequestMfaAuthenticate) {
    return $api(`${API_BASE_URL}/2fa/authenticate`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  async function twoFaReauthenticate(body: AllAuthRequestMfaAuthenticate) {
    return $api(`${API_BASE_URL}/2fa/reauthenticate`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  // A request or a resend 200 is a bare acknowledgement mid-flow: it carries no
  // auth state, so it stays out of `onAllAuthResponse` (which would read a 200
  // without a user as a logout). Only a 401/410 matters, and that is
  // `onAllAuthResponseError`.
  async function requestReauthenticationCode(body: AllAuthRequestRequestReauthenticationCode) {
    return $api(`${API_BASE_URL}/reauthenticate/code/request`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      onResponseError: authChange().onResponseError,
    })
  }

  async function confirmReauthenticationCode(body: AllAuthRequestConfirmLoginCode) {
    return $api(`${API_BASE_URL}/reauthenticate/code/confirm`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  async function resendReauthenticationCode() {
    return $api(`${API_BASE_URL}/reauthenticate/code/resend`, {
      method: 'POST',
      headers: useRequestHeaders(),
      onResponseError: authChange().onResponseError,
    })
  }

  async function requestLoginCode(body: AllAuthRequestRequestLoginCode) {
    return $api(`${API_BASE_URL}/code/request`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  async function confirmLoginCode(body: AllAuthRequestConfirmLoginCode) {
    return $api(`${API_BASE_URL}/code/confirm`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  // A resend 200 is a bare acknowledgement mid-flow: it carries no auth state, so
  // it stays out of `onAllAuthResponse` (which would read a 200 without a user
  // as a logout). Only a 401/410 matters, and that is `onAllAuthResponseError`.
  async function resendLoginCode() {
    return $api(`${API_BASE_URL}/code/resend`, {
      method: 'POST',
      headers: useRequestHeaders(),
      onResponseError: authChange().onResponseError,
    })
  }

  // A resend 200 is a bare acknowledgement mid-flow: it carries no auth state, so
  // it stays out of `onAllAuthResponse` (which would read a 200 without a user
  // as a logout). Only a 401/410 matters, and that is `onAllAuthResponseError`.
  async function resendEmailVerificationCode() {
    return $api(`${API_BASE_URL}/email/verify/resend`, {
      method: 'POST',
      headers: useRequestHeaders(),
      onResponseError: authChange().onResponseError,
    })
  }

  async function getWebAuthnRequestOptionsForReauthentication() {
    return $api(`${API_BASE_URL}/webauthn/reauthenticate`, {
      method: 'GET',
      headers: useRequestHeaders(),
      ...authChange(),
    })
  }

  async function reauthenticateUsingWebAuthn(body: AllAuthRequestReauthenticateWebAuthn) {
    return $api(`${API_BASE_URL}/webauthn/reauthenticate`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  async function authenticateUsingWebAuthn(body: AllAuthRequestAuthenticateWebAuthn) {
    return $api(`${API_BASE_URL}/webauthn/authenticate`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  async function loginUsingWebAuthn(body: AllAuthRequestLoginWebAuthn) {
    return $api(`${API_BASE_URL}/webauthn/login`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  async function getWebAuthnRequestOptionsForLogin() {
    return $api(`${API_BASE_URL}/webauthn/login`, {
      method: 'GET',
      headers: useRequestHeaders(),
      ...authChange(),
    })
  }

  async function getWebAuthnRequestOptionsForAuthentication() {
    return $api(`${API_BASE_URL}/webauthn/authenticate`, {
      method: 'GET',
      headers: useRequestHeaders(),
      ...authChange(),
    })
  }

  async function signUpByPasskey(body: AllAuthRequestPasskeySignup) {
    return $api(`${API_BASE_URL}/webauthn/signup`, {
      method: 'POST',
      headers: {
        ...useRequestHeaders(),
        ...metaSignupHeaders(),
      },
      body,
      ...authChange(),
    })
  }

  async function getWebAuthnCreateOptionsAtSignup() {
    return $api(`${API_BASE_URL}/webauthn/signup`, {
      method: 'GET',
      headers: useRequestHeaders(),
      ...authChange(),
    })
  }

  async function signupWebAuthnCredential(body: AllAuthRequestAddWebAuthnAuthenticator) {
    return $api(`${API_BASE_URL}/webauthn/signup`, {
      method: 'PUT',
      headers: useRequestHeaders(),
      body,
      ...authChange(),
    })
  }

  return {
    getSession,
    deleteSession,
    login,
    signup,
    getEmailVerify,
    emailVerify,
    reauthenticate,
    passwordRequest,
    getPasswordReset,
    passwordReset,
    providerRedirect,
    providerToken,
    providerSignup,
    twoFaAuthenticate,
    twoFaReauthenticate,
    requestReauthenticationCode,
    confirmReauthenticationCode,
    resendReauthenticationCode,
    requestLoginCode,
    confirmLoginCode,
    resendLoginCode,
    resendEmailVerificationCode,
    getWebAuthnRequestOptionsForReauthentication,
    reauthenticateUsingWebAuthn,
    authenticateUsingWebAuthn,
    loginUsingWebAuthn,
    getWebAuthnRequestOptionsForLogin,
    getWebAuthnRequestOptionsForAuthentication,
    signUpByPasskey,
    getWebAuthnCreateOptionsAtSignup,
    signupWebAuthnCredential,
  }
}
