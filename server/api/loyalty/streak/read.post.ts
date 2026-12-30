import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

/**
 * Today's reading of the signed-in shopper, for the store's reading reward
 * (`useReadingStreak`). No body: Django keeps the day, never which article.
 * Per user, so never cached; answers the streak as it now stands.
 */
export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'loyalty')
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)

  try {
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/loyalty/streak/read`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })
    return await parseDataAs(response, zRecordReadingDayResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
