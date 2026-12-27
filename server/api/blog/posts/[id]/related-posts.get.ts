import { getRouterParams, useRuntimeConfig } from 'nuxt/server'

export default defineCachedRoute(async (event) => {
  requireStoreFeature(event, 'blog')
  const config = useRuntimeConfig()
  try {
    const params = await parseRouterParams(
      event,
      zListBlogPostRelatedPath,
    )
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/blog/post/${params.id}/related_posts`, {
      method: 'GET',
    })
    return await parseDataAs(response, zListBlogPostRelatedResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
}, {
  name: 'BlogPostRelatedPosts',
  // Django purges this handler on a write of a post (its `blog_posts` surface) and of
  // a category, an author or a tag (`blog`; `src/blog/cache_surfaces.py`), so the TTL
  // only bounds a missed purge.
  maxAge: 60 * 60 * 6,
  staleMaxAge: 60 * 60 * 24,
  swr: true,
  getKey: event => tenantCacheKey(event, `related-posts:${getRouterParams(event, { decode: true }).id}`),
})
