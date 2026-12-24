import { defineEventHandler, getValidatedQuery, useRuntimeConfig } from 'nuxt/server'

export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'newsletter')
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)
  try {
    const query = await getValidatedQuery(event, zListSubscriptionTopicQuery)
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/user/subscription/topic`, {
      method: 'GET',
      query,
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })
    return await parseDataAs(response, zListSubscriptionTopicResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
