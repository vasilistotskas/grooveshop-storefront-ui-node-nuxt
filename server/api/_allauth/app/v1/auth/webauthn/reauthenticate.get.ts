import { useRuntimeConfig } from 'nuxt/server'

export default defineAllAuthHandler(async (event, parse) => {
  const config = useRuntimeConfig()
  try {
    const headers = await getAllAuthHeaders(event)
    const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/auth/webauthn/reauthenticate`, {
      method: 'GET',
      headers,
    })
    return await parse(response, zGetAllauthAppV1AuthWebauthnReauthenticateResponse)
  }
  catch (error) {
    await handleAllAuthError(event, error)
  }
})
