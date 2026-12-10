import { defineEventHandler, setResponseStatus, useRuntimeConfig } from 'nuxt/server'

/**
 * Counts a product view. The caller (`useViewCount`) fires and forgets,
 * so the answer is 204 with no body, whatever Django sends back: nothing
 * reads it, and Django stops sending the product (django #1004).
 */
export default defineEventHandler(async (event) => {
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
      },
    )
    setResponseStatus(event, 204)
    return null
  }
  catch (error) {
    return handleError(event, error)
  }
})
