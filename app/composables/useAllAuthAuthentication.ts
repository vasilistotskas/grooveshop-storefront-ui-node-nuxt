import { resolveURL, withQuery } from 'ufo'

export default function () {
  const API_BASE_URL = ALLAUTH_AUTH_URL
  // Capture the pixel + GA4 proxies at composable-setup so the
  // signup / login ``onResponse`` callbacks (which run asynchronously
  // after the network round-trip) don't try to call ``useScript*``
  // from outside Nuxt's component setup context.
  const metaPixel = useMetaPixel()
  const tiktokPixel = useTikTokPixel()
  const ga4 = useGA4()
  const { cookiesEnabledIds } = useCookieControl()
  async function getSession() {
    return $api(`${API_BASE_URL}/session`, {
      method: 'GET',
      headers: useRequestHeaders(),
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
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
      async onResponse({ response }) {
        await onAllAuthResponse(response, { explicit })
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response, { explicit })
      },
    })
  }

  async function login(body: AllAuthRequestLogin) {
    return asFreshSignIn(() => $api(`${API_BASE_URL}/login`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      async onResponse({ response }) {
        await onAllAuthResponse(response)
        // GA4: login event. allauth headless returns 200 on
        // immediate success and 401 with a flow when MFA is
        // required — we only fire on the terminal success path so
        // a TOTP-gated user doesn't get a premature login event
        // before completing 2FA. The auth plugin's
        // ``LOGGED_IN`` event would be a more accurate hook, but
        // catching it here keeps the analytics call co-located
        // with the network call and easy to audit.
        if (response.ok && response.status === 200) {
          try {
            ga4.trackLogin({ method: 'email' })
          }
          catch (pixelErr) {
            log.warn(
              'auth:ga4Login',
              String((pixelErr as Error)?.message ?? pixelErr),
            )
          }
        }
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    }))
  }

  async function signup(body: AllAuthRequestSignup) {
    // The id of this signup's Meta CompleteRegistration, minted before the
    // call so the browser event and Django's server event share it and Meta
    // counts them once. Django's UUID check wants a dashed UUID, which
    // ``metaPixel.newEventId`` (dashes stripped) is not.
    const metaEventId = crypto.randomUUID()
    const adConsent = cookiesEnabledIds.value?.includes('ad_storage') ?? false
    return asFreshSignIn(() => $api(`${API_BASE_URL}/signup`, {
      method: 'POST',
      // Sent only with ad consent: the Nitro proxy passes it on to
      // Django, whose receiver sends the server leg only for a visitor
      // who allowed advertising (``signupConsentHeaders``).
      headers: {
        ...useRequestHeaders(),
        ...(adConsent ? { 'X-Meta-Event-Id': metaEventId } : {}),
      },
      body,
      async onResponse({ response }) {
        await onAllAuthResponse(response)
        // The registration events, once, when the account is created. With
        // mandatory email verification (Django ``ACCOUNT_EMAIL_VERIFICATION``)
        // that answer is a 401 whose pending flow is ``verify_email``;
        // a 2xx is the same moment where verification is off. Any other
        // 401 (MFA, for one) is not an account.
        //
        // Meta Pixel: CompleteRegistration browser-leg. Django's
        // ``user_signed_up`` receiver fires the server-leg with rich
        // user_data (email/UA/fbp/fbc) for a visitor who allowed
        // advertising, under the same ``metaEventId`` the browser sent
        // as ``X-Meta-Event-Id``, so Meta deduplicates the two legs.
        // Wrapped to never break the signup UX.
        if (isAccountCreated(response)) {
          try {
            metaPixel.trackCompleteRegistration(
              { status: 'completed' },
              { eventID: metaEventId },
            )
            tiktokPixel.trackCompleteRegistration()
            ga4.trackSignUp({ method: 'email' })
          }
          catch (pixelErr) {
            log.warn(
              'auth:pixelCompleteRegistration',
              String((pixelErr as Error)?.message ?? pixelErr),
            )
          }
        }
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    }))
  }

  async function getEmailVerify(key: string) {
    return $api(`${API_BASE_URL}/email/verify`, {
      method: 'GET',
      headers: {
        ...useRequestHeaders(),
        'X-Email-Verification-Key': key,
      },
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function emailVerify(body: AllAuthRequestVerifyEmail) {
    return $api(`${API_BASE_URL}/email/verify`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function reauthenticate(body: AllAuthRequestReauthenticate) {
    return $api(`${API_BASE_URL}/reauthenticate`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function passwordRequest(body: AllAuthRequestRequestPassword) {
    return $api(`${API_BASE_URL}/password/request`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function getPasswordReset(key: string) {
    return $api(`${API_BASE_URL}/password/reset`, {
      method: 'GET',
      headers: {
        ...useRequestHeaders(),
        'X-Password-Reset-Key': key,
      },
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function passwordReset(body: AllAuthRequestResetPassword) {
    return $api(`${API_BASE_URL}/password/reset`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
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

  async function browserProviderRedirect(body: AllAuthRequestProviderRedirect) {
    const config = useRuntimeConfig()
    const tenantStore = useTenantStore()
    const csrfToken = useCookie('csrftoken').value

    // The social-login form MUST post to the tenant's OWN API origin —
    // posting to the platform's config.public.djangoUrl would execute the
    // OAuth flow in the platform's Django tenant schema instead of the
    // resolved tenant's, silently cross-wiring the account link.
    const authOrigin = tenantStore.apiDomain
      ? `https://${tenantStore.apiDomain}`
      : config.public.djangoUrl

    const form = document.createElement('form')
    form.method = 'POST'
    form.action = `${authOrigin}/_allauth/browser/v1/auth/provider/redirect`

    for (const [key, value] of Object.entries(body)) {
      const input = document.createElement('input')
      input.type = 'hidden'
      input.name = key
      input.value = value
      form.appendChild(input)
    }

    if (csrfToken) {
      const csrfInput = document.createElement('input')
      csrfInput.type = 'hidden'
      csrfInput.name = 'csrfmiddlewaretoken'
      csrfInput.value = csrfToken
      form.appendChild(csrfInput)
    }

    document.body.appendChild(form)
    form.submit()
  }

  async function providerToken(body: AllAuthRequestProviderToken) {
    return $api(`${API_BASE_URL}/provider/token`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function providerSignup(body: AllAuthRequestProviderSignup) {
    return $api(`${API_BASE_URL}/provider/signup`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function twoFaAuthenticate(body: AllAuthRequestMfaAuthenticate) {
    return $api(`${API_BASE_URL}/2fa/authenticate`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function twoFaReauthenticate(body: AllAuthRequestMfaAuthenticate) {
    return $api(`${API_BASE_URL}/2fa/reauthenticate`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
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
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function confirmReauthenticationCode(body: AllAuthRequestConfirmLoginCode) {
    return $api(`${API_BASE_URL}/reauthenticate/code/confirm`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function resendReauthenticationCode() {
    return $api(`${API_BASE_URL}/reauthenticate/code/resend`, {
      method: 'POST',
      headers: useRequestHeaders(),
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function requestLoginCode(body: AllAuthRequestRequestLoginCode) {
    return $api(`${API_BASE_URL}/code/request`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function confirmLoginCode(body: AllAuthRequestConfirmLoginCode) {
    return $api(`${API_BASE_URL}/code/confirm`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  // A resend 200 is a bare acknowledgement mid-flow: it carries no auth state, so
  // it stays out of `onAllAuthResponse` (which would read a 200 without a user
  // as a logout). Only a 401/410 matters, and that is `onAllAuthResponseError`.
  async function resendLoginCode() {
    return $api(`${API_BASE_URL}/code/resend`, {
      method: 'POST',
      headers: useRequestHeaders(),
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  // A resend 200 is a bare acknowledgement mid-flow: it carries no auth state, so
  // it stays out of `onAllAuthResponse` (which would read a 200 without a user
  // as a logout). Only a 401/410 matters, and that is `onAllAuthResponseError`.
  async function resendEmailVerificationCode() {
    return $api(`${API_BASE_URL}/email/verify/resend`, {
      method: 'POST',
      headers: useRequestHeaders(),
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function getWebAuthnRequestOptionsForReauthentication() {
    return $api(`${API_BASE_URL}/webauthn/reauthenticate`, {
      method: 'GET',
      headers: useRequestHeaders(),
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function reauthenticateUsingWebAuthn(body: AllAuthRequestReauthenticateWebAuthn) {
    return $api(`${API_BASE_URL}/webauthn/reauthenticate`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function authenticateUsingWebAuthn(body: AllAuthRequestAuthenticateWebAuthn) {
    return $api(`${API_BASE_URL}/webauthn/authenticate`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function loginUsingWebAuthn(body: AllAuthRequestLoginWebAuthn) {
    return $api(`${API_BASE_URL}/webauthn/login`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function getWebAuthnRequestOptionsForLogin() {
    return $api(`${API_BASE_URL}/webauthn/login`, {
      method: 'GET',
      headers: useRequestHeaders(),
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function getWebAuthnRequestOptionsForAuthentication() {
    return $api(`${API_BASE_URL}/webauthn/authenticate`, {
      method: 'GET',
      headers: useRequestHeaders(),
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function signUpByPasskey(body: AllAuthRequestPasskeySignup) {
    return $api(`${API_BASE_URL}/webauthn/signup`, {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function getWebAuthnCreateOptionsAtSignup() {
    return $api(`${API_BASE_URL}/webauthn/signup`, {
      method: 'GET',
      headers: useRequestHeaders(),
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
    })
  }

  async function signupWebAuthnCredential(body: AllAuthRequestAddWebAuthnAuthenticator) {
    return $api(`${API_BASE_URL}/webauthn/signup`, {
      method: 'PUT',
      headers: useRequestHeaders(),
      body,
      async onResponse({ response }) {
        await onAllAuthResponse(response)
      },
      async onResponseError({ response }) {
        await onAllAuthResponseError(response)
      },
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
    browserProviderRedirect,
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
