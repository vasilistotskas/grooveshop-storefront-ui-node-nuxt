import { defineEventHandler, readValidatedBody, useRuntimeConfig } from 'nuxt/server'

/**
 * The signed-in customer's devices. A POST because the caller names its own
 * browser's address (`endpoint`), which marks that device `current`.
 */
export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'webPush')
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)
  try {
    const body = await readValidatedBody(event, zApiV1NotificationPushDevicesCreateBody)
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/notification/push/devices`, {
      method: 'POST',
      body,
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })
    return await parseDataAs(response, zApiV1NotificationPushDevicesCreateResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
