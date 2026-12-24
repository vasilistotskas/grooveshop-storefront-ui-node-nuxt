import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

/**
 * The signed-in shopper's loyalty summary. Per user, so never cached; a
 * visitor who is not signed in gets the 401 of `requireAllAuthAccessToken`,
 * as on the other loyalty routes.
 */
export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'loyalty')
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)

  try {
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/loyalty/summary`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })
    return await parseDataAs(response, zGetLoyaltySummaryResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
