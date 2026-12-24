import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

// Subscribing goes through Django's topic action, not by creating a
// subscription row: the action applies the topic's confirmation rule
// (PENDING with an email, or ACTIVE), records the language, and re-arms
// an UNSUBSCRIBED or BOUNCED row that a fresh row would collide with.
export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'newsletter')
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)
  try {
    const params = await parseRouterParams(event, zSubscribeToTopicPath)
    const response = await useBackendFetch(event)(
      `${config.apiBaseUrl}/user/subscription/topic/${params.id}/subscribe`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    )
    return await parseDataAs(response, zSubscribeToTopicResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
