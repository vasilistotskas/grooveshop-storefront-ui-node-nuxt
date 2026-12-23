import { getRouterParam, getValidatedQuery, useRuntimeConfig } from 'nuxt/server'
import { getQuery } from 'h3'

export default defineCachedRoute(async (event) => {
  requireStoreFeature(event, 'catalogue', 'productReviews')
  const config = useRuntimeConfig()
  try {
    const params = await parseRouterParams(event, zListProductReviewsPath)
    // Forwarded, not dropped: the product page's page/ordering choice
    // used to end here and every caller got page 1, newest first.
    const query = await getValidatedQuery(event, zListProductReviewsQuery)
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/product/${params.id}/reviews`, {
      method: 'GET',
      query,
      headers: createHeaders(event, null, null),
    })
    return await parseDataAs(response, zListProductReviewsResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
}, {
  name: 'ProductReviewsViewSet',
  // An hour: Django's `products` surface purges this handler on a review or
  // product write (`src/product/cache_surfaces.py`), so the TTL only bounds a missed purge.
  maxAge: 60 * 60,
  staleMaxAge: 60 * 60 * 24,
  swr: true,
  // The query is part of the key: two sorts or two pages of the same
  // product are different responses.
  getKey: event => tenantCacheKey(
    event,
    `product-reviews:${getRouterParam(event, 'id', { decode: true })}:${JSON.stringify(getQuery(event))}`,
  ),
})
