import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

/**
 * Reads one historical snapshot of the store's brand guide in the same shape
 * as `GET builder/brand-guide`, for the panel's read-only preview.
 *
 * Staff only, never cached.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const { headers } = await requireBuilderStaff(event)
    const { id } = await parseRouterParams(event, ZodBuilderBrandGuideHistoryParams)
    const response = await useBackendFetch(event)(
      `${config.apiBaseUrl}/builder/brand-guide/history/${id}`,
      { method: 'GET', headers },
    )
    event.res.headers.set('Cache-Control', 'private, no-store')
    return await parseDataAs(response, zApiV1BuilderBrandGuideHistoryRetrieveResponse)
  }
  catch (error) {
    event.res.headers.set('Cache-Control', 'private, no-store')
    return handleError(event, error)
  }
})
