import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

/**
 * What shipping the visitor's cart costs as it is: the cart's "shipping
 * from X" line (`useCartShippingFrom`), shown while free shipping does not
 * apply.
 *
 * Django prices it as checkout would (`GET /shipping/cart`): to the store's
 * first shipping country, after the cart's free-shipping threshold and its
 * own promotions, leaving out every delivery that cannot carry it.
 * `estimate` is `null` when the request names no cart, the cart is empty,
 * the store ships nowhere or no delivery can take it.
 *
 * The request names the cart the way every cart route does
 * (`getCartIdentityHeaders`), and the answer is that cart's alone, so it is
 * never cached.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/shipping/cart`, {
      method: 'GET',
      headers: {
        ...createHeaders(event),
        ...await getCartIdentityHeaders(event),
      },
      timeout: COURIER_READ_LIMIT_MS,
    })
    return await parseDataAs(response, zGetCartShippingResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
