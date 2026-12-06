import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

/**
 * Reads the store's brand guide (`GET builder/brand-guide`), its served
 * languages and field caps. When no guide has been saved yet, Django returns
 * defaults with `revision: 0`.
 *
 * Staff only, never cached.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const { headers } = await requireBuilderStaff(event)
    const response = await useBackendFetch(event)(
      `${config.apiBaseUrl}/builder/brand-guide`,
      { method: 'GET', headers },
    )
    event.res.headers.set('Cache-Control', 'private, no-store')
    return await parseDataAs(response, zApiV1BuilderBrandGuideRetrieveResponse)
  }
  catch (error) {
    event.res.headers.set('Cache-Control', 'private, no-store')
    return handleError(event, error)
  }
})
