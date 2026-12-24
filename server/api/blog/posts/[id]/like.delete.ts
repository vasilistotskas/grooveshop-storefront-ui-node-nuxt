import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'blog')
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)
  try {
    const params = await parseRouterParams(
      event,
      zUnlikeBlogPostPath,
    )
    const response = await useBackendFetch(event)(
      `${config.apiBaseUrl}/blog/post/${params.id}/like`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    )
    return await parseDataAs(response, zUnlikeBlogPostResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
