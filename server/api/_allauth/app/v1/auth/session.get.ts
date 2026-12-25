import { useRuntimeConfig } from 'nuxt/server'

export default defineAllAuthHandler(async (event) => {
  const config = useRuntimeConfig()
  const wideLog = event.context.log
  wideLog?.set({ auth: { method: 'session' } })
  try {
    const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/auth/session`, {
      method: 'GET',
      headers: await getAllAuthHeaders(event),
    })
    const sessionResponse = await parseDataAs(response, zGetAllauthAppV1AuthSessionResponse)
    await processAllAuthSession(event, sessionResponse)
    if (sessionResponse.meta?.is_authenticated === false) {
      await endUserSession(event, 'expired')
    }
    return sessionResponse
  }
  catch (error) {
    await handleAllAuthError(event, error)
  }
})
