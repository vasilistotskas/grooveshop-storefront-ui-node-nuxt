import { useRuntimeConfig } from 'nuxt/server'

export default defineAllAuthHandler(async (event, parse) => {
  const config = useRuntimeConfig()
  try {
    const headers = await getAllAuthHeaders(event)
    const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/account/authenticators/totp`, {
      method: 'GET',
      headers,
    })
    return await parse(response, zGetAllauthAppV1AccountAuthenticatorsTotpResponse)
  }
  catch (error) {
    // No authenticator yet: allauth answers 404 with the secret to enrol with.
    if (isNotFoundResponseError(error)) {
      return await parse(error.data, zAllAuthTotpNotFoundResponse)
    }
    await handleAllAuthError(event, error)
  }
})
