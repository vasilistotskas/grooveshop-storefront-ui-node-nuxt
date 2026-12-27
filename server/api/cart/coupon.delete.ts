import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

/**
 * Detach the applied coupon code from the cart.
 */
export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'cart', 'promotions')
  const config = useRuntimeConfig()
  const cartSession = useCartSession(event)

  try {
    const cartHeaders = await cartSession.getCartHeaders()

    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/cart/coupon`, {
      method: 'DELETE',
      headers: cartHeaders,
    })

    return await parseDataAs(response, zRemoveCartCouponResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
