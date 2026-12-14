import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

/** What the signed-in owner can still withdraw from this order; 404 when nothing is open. */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)
  try {
    const params = await parseRouterParams(event, zRetrieveOrderWithdrawalEligibilityPath)
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/order/${params.id}/withdrawal-eligibility`, {
      method: 'GET',
      headers: createHeaders(event, null, accessToken),
    })
    return await parseDataAs(response, zRetrieveOrderWithdrawalEligibilityResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
