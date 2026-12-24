import { defineEventHandler, getValidatedQuery, useRuntimeConfig } from 'nuxt/server'

/**
 * Lists the authenticated user's product alert subscriptions. Requires
 * auth — guests cannot list alerts (the backend returns an empty set).
 */
export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'productAlerts')
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)
  try {
    const query = await getValidatedQuery(event, zListProductAlertQuery)
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/product/alert`, {
      method: 'GET',
      query,
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })
    return await parseDataAs(response, zListProductAlertResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
