import { useRuntimeConfig } from 'nuxt/server'

export default defineAllAuthHandler(async (event, parse) => {
  const config = useRuntimeConfig()
  try {
    const headers = await getAllAuthHeaders(event)
    const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/account/authenticators/totp/svg`, {
      method: 'GET',
      headers,
    })
    // A shopper who has the authenticator: allauth's status, a 200.
    return await parse(response, zGetAllauthAppV1AccountAuthenticatorsTotpSvgResponse)
  }
  catch (error) {
    if (isAllAuthError(error)) {
      if (error.data.status === 404 && 'meta' in error.data) {
        return await parse(error.data, ZodTotpSvgSetup)
      }
    }
    await handleAllAuthError(event, error)
  }
})
