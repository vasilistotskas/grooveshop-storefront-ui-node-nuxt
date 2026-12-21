import { getRouterParam, useRuntimeConfig } from 'nuxt/server'

/**
 * What shipping one product costs bought on its own: the product page's
 * "shipping from X" line (`useProductAssurances`).
 *
 * Django prices it as checkout would price a cart holding that product
 * alone (`GET /shipping/product/<product_id>`): to the store's first
 * shipping country, after its free-shipping threshold and the automatic
 * promotions, leaving out every delivery that cannot carry it. `estimate`
 * is `null` when the store ships nowhere or no delivery can take it; 404
 * for a missing or inactive product.
 *
 * The file is named for `product_id`, the URL template expression the
 * generated path schema names its param after.
 *
 * The same answer for every visitor, so cached per store and product
 * (and per language, as `tenantCacheKey` keys every route, though the
 * payload carries no prose). Django's `shipping`,
 * `products` and `promotions` surfaces all purge `shipping.product`, since
 * a rate, the product and a promotion each move it; the TTL is the
 * backstop.
 *
 * Never served stale (`swr: false`, no `staleMaxAge`): the answer's
 * `estimatedDelivery` holds only until `estimatedDeliveryValidUntil`, and
 * a copy of it "is shown only before" that moment (Django's
 * `product_shipping_max_age`). Serving a stale entry while it refreshes
 * would show the date for up to `staleMaxAge` past it. What the cache can
 * still hold past the cutoff, at most `maxAge`, `useProductAssurances`
 * hides by the visitor's own clock.
 */
export default defineCachedRoute(async (event) => {
  const config = useRuntimeConfig()
  try {
    const params = await parseRouterParams(event, zGetProductShippingPath)
    const response = await useBackendFetch(event)(
      `${config.apiBaseUrl}/shipping/product/${params.product_id}`,
      {
        method: 'GET',
        headers: createHeaders(event, null, null),
      },
    )
    return await parseDataAs(response, zGetProductShippingResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
}, {
  name: 'shipping.product',
  maxAge: 60 * 5,
  swr: false,
  getKey: event =>
    tenantCacheKey(
      event,
      `shipping-product:${getRouterParam(event, 'product_id', { decode: true })}`,
    ),
})
