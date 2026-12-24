import { defineEventHandler, getValidatedQuery, useRuntimeConfig } from 'nuxt/server'

export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'newsletter')
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)
  try {
    const query = await getValidatedQuery(event, zListUserSubscriptionQuery)
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/user/subscription`, {
      method: 'GET',
      query,
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })
    return await parseDataAs(response, zListUserSubscriptionResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
