import { defineEventHandler, setResponseStatus, useRuntimeConfig } from 'nuxt/server'

/** Removes one of the signed-in customer's devices; Django checks it is theirs. */
export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'webPush')
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)
  try {
    const params = await parseRouterParams(event, zApiV1NotificationPushDevicesDestroyPath)
    await useBackendFetch(event)(`${config.apiBaseUrl}/notification/push/devices/${params.id}`, {
      method: 'DELETE',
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
