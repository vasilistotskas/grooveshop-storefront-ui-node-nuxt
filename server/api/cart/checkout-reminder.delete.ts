import { defineEventHandler, setResponseStatus, useRuntimeConfig } from 'nuxt/server'

/**
 * The guest unticked the reminder box: Django deletes the address and the
 * consent it holds for the session's cart (`204` also when it held none).
 */
export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'cart')
  const config = useRuntimeConfig()
  try {
    await useBackendFetch(event)(`${config.apiBaseUrl}/cart/checkout-reminder`, {
      method: 'DELETE',
      headers: { ...createHeaders(event), ...await getCartIdentityHeaders(event) },
    })
    setResponseStatus(event, 204)
    return null
  }
  catch (error) {
    return handleError(event, error)
  }
})
