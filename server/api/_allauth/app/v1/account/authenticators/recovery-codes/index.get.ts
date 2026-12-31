import { useRuntimeConfig } from 'nuxt/server'

export default defineAllAuthHandler(async (event, parse) => {
  const config = useRuntimeConfig()
  try {
    const headers = await getAllAuthHeaders(event)
    const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/account/authenticators/recovery-codes`, {
      method: 'GET',
      headers,
    })
    return await parse(response, zGetAllauthAppV1AccountAuthenticatorsRecoveryCodesResponse)
  }
  catch (error) {
    await handleAllAuthError(event, error)
  }
})
