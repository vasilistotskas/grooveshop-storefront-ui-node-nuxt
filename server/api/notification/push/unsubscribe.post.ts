import { defineEventHandler, readValidatedBody, setResponseStatus, useRuntimeConfig } from 'nuxt/server'

/**
 * Removes this browser from the signed-in customer's devices. Not gated on
 * the store's `webPush` feature, as Django's is not: a device registered
 * before the store switched notices off can still be removed.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)
  try {
    const body = await readValidatedBody(event, zApiV1NotificationPushUnsubscribeCreateBody)
    await useBackendFetch(event)(`${config.apiBaseUrl}/notification/push/unsubscribe`, {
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
