import { defineEventHandler, setResponseStatus, useRuntimeConfig } from 'nuxt/server'

/**
 * Counts a product view. The caller (`useViewCount`) fires and forgets, so
 * a counted view answers 204 with no body, whatever body Django's success
 * carries: nothing reads it, and Django stops sending the product (django
 * #1004). A refusal (the throttle's 429) passes through `handleError` with
 * Django's status and body.
 */
export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'catalogue')
  const config = useRuntimeConfig()
  try {
    const params = await parseRouterParams(
      event,
      zIncrementProductViewsPath,
    )
    // useBackendFetch relays the visitor's identity: Django throttles
    // view counting per visitor, and a bare $fetch reaches it as this
    // pod, putting every anonymous visitor in one shared bucket.
    await useBackendFetch(event)(
      `${config.apiBaseUrl}/product/${params.id}/update_view_count`,
      {
        method: 'POST',
        timeout: COUNT_LIMIT_MS,
      },
    )
    setResponseStatus(event, 204)
    return null
  }
  catch (error) {
    return handleError(event, error)
  }
})
