import { getRouterParam, getValidatedQuery, useRuntimeConfig } from 'nuxt/server'
import { getQuery } from 'h3'

/** Seconds an answer is kept: the TTL behind Django's purges. */
const PRODUCT_OFFERS_MAX_AGE = 60 * 5

/**
 * Offers that apply to one product.
 *
 * Feeds the product page's offer panel. Same gating and the same
 * ``useBackendFetch`` requirement as the sibling ``/api/promotions``
 * listing: Promotion rows are per-tenant, and a raw ``$fetch`` carries
 * no ``X-Forwarded-Host``, so Django resolves the PUBLIC schema and
 * every tenant gets an empty list.
 *
 * Django answers 404 when either promotions gate is off OR the product
 * does not exist, so ``handleError`` propagates that and the panel
 * renders nothing rather than an error — a store with promotions
 * disabled is indistinguishable from one that never had the route.
 *
 * The file is named for ``product_id``, not ``id``, so the generated
 * ``zListProductPromotionsPath`` validates the router params directly
 * — the param name is Django's URL template expression
 * (``/promotion/product/{product_id}``), which the schema keeps as is.
 *
 * ``languageCode`` rides along for the same reason as the sibling
 * listing: Django resolves the offer's name and description
 * server-side, so without it the panel is monolingual whatever locale
 * the product page is being read in.
 *
 * Cached per tenant, per product AND per language: the answer follows
 * the store's campaigns and, for the price a row gives, the product's own
 * price and category. Django's ``promotions``, ``products`` and
 * ``categories`` cache surfaces purge this handler and the rendered
 * ``/products`` pages when one of them changes, so the TTL is the backstop
 * rather than the mechanism. The prices are the consumer's for every caller:
 * ``useProductPromotions`` leaves them out for a shopper with a wholesale
 * price.
 *
 * A row holds until its ``validUntil``, the first end among the promotions its
 * price rests on, and no entry outlives one.
 */
export default defineCachedRoute(async (event) => {
  requireStoreFeature(event, 'promotions')
  const config = useRuntimeConfig()
  try {
    const params = await parseRouterParams(
      event,
      zListProductPromotionsPath,
    )
    const query = await getValidatedQuery(event, zLocalizedQuery)
    const response = await useBackendFetch(event)(
      `${config.apiBaseUrl}/promotion/product/${params.product_id}`,
      { method: 'GET', query },
    )
    return await parseDataAs(response, zListProductPromotionsResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
}, {
  name: 'ProductPromotionList',
  maxAge: PRODUCT_OFFERS_MAX_AGE,
  validUntil: offers => offers.map(({ validUntil }) => validUntil),
  getKey: event =>
    tenantCacheKey(
      event,
      `promotions:product:${getRouterParam(event, 'product_id', { decode: true })}`
      + `:${getQuery(event).languageCode ?? ''}`,
    ),
})
