import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

/** The withdrawal statements the signed-in owner sent for this order. */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)
  try {
    const params = await parseRouterParams(event, zListOrderWithdrawalsPath)
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/order/${params.id}/withdrawals`, {
      method: 'GET',
      headers: createHeaders(event, null, accessToken),
    })
    return await parseDataAs(response, zListOrderWithdrawalsResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
