import { defineEventHandler, readValidatedBody, useRuntimeConfig } from 'nuxt/server'

/**
 * Whether the signed-in shopper's reading badge shows beside their comments.
 * Per user, so never cached; answers the streak as it now stands.
 */
export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'loyalty')
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)

  try {
    const body = await readValidatedBody(event, zSetReadingBadgeBody)
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/loyalty/streak/badge`, {
      method: 'PUT',
      body,
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })
    return await parseDataAs(response, zSetReadingBadgeResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
