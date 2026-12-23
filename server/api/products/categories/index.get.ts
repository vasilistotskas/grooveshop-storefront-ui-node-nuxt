import { z } from 'zod'
import { getValidatedQuery, useRuntimeConfig } from 'nuxt/server'
import { getQuery } from 'h3'

export default defineCachedRoute(async (event) => {
  requireStoreFeature(event, 'catalogue')
  const config = useRuntimeConfig()
  const query = await getValidatedQuery(event, z.object({
    idIn: z.union([z.string(), z.array(z.string())]).optional(),
    languageCode: z.string().optional(),
    pageSize: z.union([z.number(), z.string()]).optional(),
  }).passthrough())

  // Build the backend query, mapping frontend params to Django filter params
  const backendQuery: Record<string, unknown> = { ...query }

  // Map idIn to id__in for Django filter
  if (query.idIn) {
    backendQuery.id__in = query.idIn
    delete backendQuery.idIn
  }

  try {
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/product/category`, {
      method: 'GET',
      query: backendQuery,
      headers: createHeaders(event, null, null),
    })
    return await parseDataAs(response, zListProductCategoryResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
}, {
  name: 'ProductCategoryViewSet',
  maxAge: 60 * 60, // 1 hour cache - categories rarely change
  staleMaxAge: 60 * 60 * 24, // Serve stale for 24 hours while revalidating
  swr: true,
  getKey: (event) => {
    const query = getQuery(event)
    // The Zod schema uses .passthrough(), so ANY extra query param is
    // forwarded to Django and changes the upstream response — the key
    // must therefore cover the whole query, not an allowlist, or two
    // different requests collide on one cache entry. Same canonicalized
    // pattern as products/index.get.ts: drop empties, sort keys.
    const filtered = Object.entries(query)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => `${k}=${Array.isArray(v) ? v.toSorted().join(',') : v}`)
      .sort()
      .join('&')
    return tenantCacheKey(event, `categories:${filtered || 'default'}`)
  },
})
