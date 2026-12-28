import type { AsyncDataRequestStatus } from '#app/composables/asyncData'

interface ErrorRecord {
  config: SerializedError | null
}

interface StatusRecord {
  config: AsyncDataRequestStatus
}

const errorsFactory = (): ErrorRecord => ({
  config: null,
})

const statusFactory = (): StatusRecord => ({
  config: 'idle',
})

export const useAuthStore = defineStore('auth', () => {
  const config = ref<GetAllauthAppV1ConfigResponse['data']>()
  const session = ref<AllAuthAuthenticatedResponse['data']>()
  const sessions = ref<GetAllauthAppV1AuthSessionsResponse['data']>([])
  const authenticators = ref<GetAllauthAppV1AccountAuthenticatorsResponse['data']>()
  const status = ref<StatusRecord>(statusFactory())
  const error = ref<ErrorRecord>(errorsFactory())

  const hasCurrentPassword = computed(() => {
    return session.value?.user?.has_usable_password ?? false
  })

  const otherSessions = computed(() => {
    return sessions.value?.filter(session => !session.is_current)
  })

  const totpAuthenticator = computed(() => {
    return authenticators.value?.find(authenticator => authenticator.type === AuthenticatorType.TOTP)
  })

  const webauthnAuthenticator = computed(() => {
    return authenticators.value?.find(authenticator => authenticator.type === AuthenticatorType.WEBAUTHN)
  })

  const recoveryCodesAuthenticator = computed(() => {
    return authenticators.value?.find(authenticator => authenticator.type === AuthenticatorType.RECOVERY_CODES)
  })

  const setupConfig = async () => {
    // A store without customer accounts has no sign-in to configure, and
    // Django answers 404 on allauth there (`feature_gate:refused`). Read
    // from the `tenant` state: the setup plugin calls this before the
    // tenant store is filled (`app:created`).
    if (!storeFeatureOn(useTenant().value, 'customerAccounts')) return
    try {
      status.value.config = 'pending'
      const data = await $api<GetAllauthAppV1ConfigResponse>(
        ALLAUTH_CONFIG_URL,
        {
          method: 'GET',
          headers: useRequestHeaders(),
        },
      )
      // An empty answer is no config: report it, rather than leave the
      // sign-in and sign-up forms waiting on 'pending' for ever.
      if (!data) throw new Error('allauth config: empty response')
      config.value = data.data
      status.value.config = 'success'
    }
    catch (err) {
      config.value = undefined
      status.value.config = 'error'
      error.value.config = serializeError(err)
      log.error({ action: 'auth:setupConfig', error: err })
    }
  }

  const setupSession = async () => {
    const { loggedIn } = useUserSession()
    if (!loggedIn.value) {
      return
    }
    const sameShopper = useSameShopper()()

    try {
      const { getSession } = useAllAuthAuthentication()
      const data = await getSession()

      if (data && sameShopper()) {
        session.value = data.data
      }
    }
    catch (err: unknown) {
      log.error({ action: 'auth:setupSession', error: err })
      // No clear() here on 401/410 — getSession's onAllAuthResponseError
      // already fires auth:change which routes through handleLoggedOut →
      // clear(). Calling clear() a second time triggers the setup.ts
      // watch of who is signed in twice and double-fires cleanCartState.
    }
  }

  const setupSessions = async () => {
    const { loggedIn } = useUserSession()
    if (!loggedIn.value) {
      return
    }
    const sameShopper = useSameShopper()()

    try {
      const { getSessions } = useAllAuthSessions()
      const data = await getSessions()

      if (data && sameShopper()) {
        sessions.value = data.data
      }
    }
    catch (err) {
      log.error({ action: 'auth:setupSessions', error: err })
    }
  }

  const setupAuthenticators = async () => {
    const { loggedIn } = useUserSession()
    if (!loggedIn.value) {
      return
    }
    const sameShopper = useSameShopper()()

    try {
      const { getAuthenticators } = useAllAuthAccount()
      const data = await getAuthenticators()

      if (data && sameShopper()) {
        authenticators.value = data.data
      }
    }
    catch (err) {
      log.error({ action: 'auth:setupAuthenticators', error: err })
    }
  }

  const clearAuthState = () => {
    session.value = undefined
    sessions.value = []
    authenticators.value = undefined
  }

  return {
    session,
    sessions,
    authenticators,
    config,
    status,
    error,
    hasCurrentPassword,
    otherSessions,
    totpAuthenticator,
    webauthnAuthenticator,
    recoveryCodesAuthenticator,
    setupConfig,
    setupSession,
    setupSessions,
    setupAuthenticators,
    clearAuthState,
  }
})
