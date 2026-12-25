import { defineEventHandler, setResponseStatus, useRuntimeConfig } from 'nuxt/server'

/**
 * Counts a blog post view, once per session for a reader who has one. The
 * caller (`useViewCount`) fires and forgets, so a counted view answers 204
 * with no body, whatever body Django's success carries: nothing reads it,
 * and Django stops sending the post (django #1004). A refusal (the
 * throttle's 429) passes through `handleError` with Django's status and body.
 */
export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'blog')
  const config = useRuntimeConfig()

  const params = await parseRouterParams(
    event,
    zIncrementBlogPostViewsPath,
  )

  // Per-session deduplication: skip the upstream call if this session has
  // already incremented the view count for this post. Only a reader who
  // already has a session is remembered: creating one to count views
  // would store an identifier on every reader's device. Django throttles
  // view counting per visitor for the rest.
  const session = await readUserSession(event)
  const viewedPosts = session.viewedPosts ?? []
  const postId = String(params.id)

  if (viewedPosts.includes(postId)) {
    // Already viewed in this session: counted, without asking Django again.
    setResponseStatus(event, 204)
    return null
  }

  // Record in session (fire-and-forget; view dedup is best-effort). On a
  // store without customer accounts the session read above may still hold
  // a refused identity and a stale cart id, and this response can reach the
  // browser after newer writes: it carries neither back.
  if (requestHasSession(event)) {
    const update = { viewedPosts: [...viewedPosts, postId] }
    const write = customerAccountsOff(event)
      ? dropSignedInIdentity(event, update)
      : replaceUserSession(event, { ...session, ...update })
    write.catch(() => {})
  }

  try {
    // useBackendFetch relays the visitor's identity: Django throttles
    // view counting per visitor, and a bare $fetch reaches it as this
    // pod, putting every anonymous reader in one shared bucket.
    await useBackendFetch(event)(
      `${config.apiBaseUrl}/blog/post/${params.id}/update_view_count`,
      {
        method: 'POST',
        timeout: COUNT_LIMIT_MS,
      },
    )
    setResponseStatus(event, 204)
    return null
  }
  catch (error) {
    return handleError(event, error)
  }
})
