import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'newsletter')
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)
  try {
    const params = await parseRouterParams(
      event,
      zDestroyUserSubscriptionPath,
    )
    const response = await useBackendFetch(event)(
      `${config.apiBaseUrl}/user/subscription/${params.id}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    )
    return await parseDataAs(response, zDestroyUserSubscriptionResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
