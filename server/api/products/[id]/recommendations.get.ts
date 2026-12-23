import { DEFAULT_LOCALE } from '~~/i18n/locales'
import { createError, getRouterParam, getValidatedQuery, useRuntimeConfig } from 'nuxt/server'
import { getQuery } from 'h3'

// Cached per (tenant host, seed, surface, limit, exclude, locale): the
// engine's answer for a product is shared by every viewer. What is
// per viewer is applied elsewhere — wholesale prices by useB2BPricing
// on the client, and the impression by the strip itself when it is
// shown: its beacon's answer names the showing's id, and the body cached
// here names none (Django writes no event on this read). Django's ``recommendations`` cache surface purges
// ``productRecommendations`` when a product, a curated relation or a slot
// changes, so the TTL only bounds a missed purge.
export default defineCachedRoute(async (event) => {
  requireStoreFeature(event, 'productSuggestions')
  const config = useRuntimeConfig()
  try {
    const seed = Number(getRouterParam(event, 'id', { decode: true }))
    if (!Number.isInteger(seed) || seed < 1) {
      throw createError({ status: 400, statusText: 'Bad Request' })
    }
    const query = await getValidatedQuery(event, zApiV1RecommendationsRetrieveQuery)
    // useBackendFetch: X-Forwarded-Host resolves the tenant schema and
    // X-Language picks the translation the names are served in.
    const response = await useBackendFetch(event)(
      `${config.apiBaseUrl}/recommendations`,
      {
        method: 'GET',
        query: { ...query, seed },
      },
    )
    return await parseDataAs(response, zApiV1RecommendationsRetrieveResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
}, {
  name: 'productRecommendations',
  maxAge: 60 * 60,
  staleMaxAge: 60 * 60 * 24,
  swr: true,
  getKey: (event) => {
    const query = getQuery(event)
    const locale = (event.context.locale as string | undefined) || DEFAULT_LOCALE
    const filtered = Object.entries(query)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => `${k}=${Array.isArray(v) ? v.toSorted().join(',') : v}`)
      .sort()
      .join('&')
    return tenantCacheKey(
      event,
      `recommendations:${getRouterParam(event, 'id', { decode: true })}:${locale}:${filtered || 'default'}`,
    )
  },
})
