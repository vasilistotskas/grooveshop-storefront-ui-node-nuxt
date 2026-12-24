import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'blogComments')
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)
  try {
    const params = await parseRouterParams(
      event,
      zUnlikeBlogCommentPath,
    )
    const response = await useBackendFetch(event)(
      `${config.apiBaseUrl}/blog/comment/${params.id}/like`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    )
    return await parseDataAs(response, zUnlikeBlogCommentResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
