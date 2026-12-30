import { defineEventHandler, readValidatedBody, setResponseStatus, useRuntimeConfig } from 'nuxt/server'

/** Registers the signed-in customer's browser for the store's notices. */
export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'webPush')
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)
  try {
    const body = await readValidatedBody(event, zApiV1NotificationPushSubscribeCreateBody)
    await useBackendFetch(event)(`${config.apiBaseUrl}/notification/push/subscribe`, {
      method: 'POST',
      body,
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })
    setResponseStatus(event, 204)
    return null
  }
  catch (error) {
    return handleError(event, error)
  }
})
