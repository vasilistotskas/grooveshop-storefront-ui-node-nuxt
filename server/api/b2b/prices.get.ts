import { defineEventHandler, getValidatedQuery, useRuntimeConfig } from 'nuxt/server'

// Never cached — wholesale prices are per-customer-group; any caching
// here (or auth-forwarding from a cached handler) would cross-pollinate
// price tiers between customers.
export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'wholesale')
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)
  try {
    const query = await getValidatedQuery(event, zGetB2bPricesQuery)
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/b2b/prices`, {
      method: 'GET',
      query,
      headers: createHeaders(event, null, accessToken),
    })
    return await parseDataAs(response, zGetB2bPricesResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
