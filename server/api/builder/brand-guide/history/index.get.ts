import { defineEventHandler, getValidatedQuery, useRuntimeConfig } from 'nuxt/server'

/**
 * Lists one page of the store's brand guide history, newest first.
 *
 * Staff only, never cached.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const { headers } = await requireBuilderStaff(event)
    const { page } = await getValidatedQuery(event, ZodBuilderVersionsQuery)
    const response = await useBackendFetch(event)(
      `${config.apiBaseUrl}/builder/brand-guide/history`,
      { method: 'GET', headers, query: { page: page ?? 1, pageSize: BUILDER_VERSIONS_PAGE_SIZE } },
    )
    event.res.headers.set('Cache-Control', 'private, no-store')
    return await parseDataAs(response, zApiV1BuilderBrandGuideHistoryListResponse)
  }
  catch (error) {
    event.res.headers.set('Cache-Control', 'private, no-store')
    return handleError(event, error)
  }
})
