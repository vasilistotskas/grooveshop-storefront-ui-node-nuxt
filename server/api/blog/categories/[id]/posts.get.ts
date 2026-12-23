import { getRouterParam, getValidatedQuery, useRuntimeConfig } from 'nuxt/server'
import { getQuery } from 'h3'

export default defineCachedRoute(async (event) => {
  requireStoreFeature(event, 'blog')
  const config = useRuntimeConfig()
  try {
    const query = await getValidatedQuery(event, zListBlogCategoryPostsQuery)
    const params = await parseRouterParams(
      event,
      zListBlogCategoryPostsPath,
    )
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/blog/category/${params.id}/posts`, {
      method: 'GET',
      query,
    })
    return await parseDataAs(response, zListBlogCategoryPostsResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
}, {
  name: 'BlogCategoryPostsViewSet',
  maxAge: 60 * 10,
  staleMaxAge: 60 * 60,
  swr: true,
  getKey: event => tenantCacheKey(event, `blog-category-posts:${getRouterParam(event, 'id', { decode: true })}:${JSON.stringify(getQuery(event))}`),
})
