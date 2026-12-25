import { defineEventHandler, readValidatedBody, useRuntimeConfig } from 'nuxt/server'

/**
 * A product view for Meta's Conversions API, sent beside the browser's pixel
 * (`useMetaPixel`). Nothing is asked of Django unless this request may be
 * reported (`browseEventHeaders`); the answer is then empty.
 */
export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'catalogue')
  const config = useRuntimeConfig()

  try {
    const body = await readValidatedBody(event, zReportViewContentBody)
    const headers = browseEventHeaders(event)
    if (!headers[META_EVENT_ID_HEADER]) return null

    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/meta-capi/view-content`, {
      method: 'POST',
      headers,
      body,
      timeout: COUNT_LIMIT_MS,
    })
    return await parseDataAs(response, zReportViewContentResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
