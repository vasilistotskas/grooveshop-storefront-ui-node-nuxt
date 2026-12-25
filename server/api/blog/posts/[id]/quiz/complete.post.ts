import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

/**
 * Tells Django that the signed-in customer finished the quiz of a post.
 * Django pays the store's points once per account and post, or says why not.
 *
 * It takes no body and reads none: the answers are not sent to the store,
 * and the privacy policy says so.
 */
export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'blog')
  requireStoreFeature(event, 'loyalty')
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)
  try {
    const params = await parseRouterParams(event, zCompleteBlogPostQuizPath)
    const response = await useBackendFetch(event)(
      `${config.apiBaseUrl}/blog/post/${params.id}/quiz/complete`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    )
    return await parseDataAs(response, zCompleteBlogPostQuizResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
