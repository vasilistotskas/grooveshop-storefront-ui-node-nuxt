import { defineEventHandler, readValidatedBody, useRuntimeConfig } from 'nuxt/server'

export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'feedback')
  const config = useRuntimeConfig()
  try {
    const body = await readValidatedBody(event, zCreateFeedbackBody)
    // useBackendFetch so Django resolves the tenant from X-Forwarded-Host
    // — feedback rows must land in that tenant's schema and its
    // notification email must go to that tenant's support inbox (same
    // rationale as contact/index.post.ts).
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/feedback`, {
      method: 'POST',
      body,
    })
    return await parseDataAs(response, zCreateFeedbackResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
