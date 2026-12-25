import { useStorage } from 'nitropack/runtime'
import { defineEventHandler, setResponseStatus, useRuntimeConfig } from 'nuxt/server'

const SEEN_FOR_S = 24 * 60 * 60

/**
 * Counts a blog post view, once a day for a reader who is known. The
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

  // Once a day for a reader who has a session or a cart to be known by; noted
  // here, not in the session, whose every write sends the whole of it back.
  // Only them: an identifier of its own to count views would be stored on
  // every reader's device. Django throttles view counting per visitor for the
  // rest. The note is best-effort: without it the view is counted.
  const reader = (await readUserSession(event)).id ?? (await getCartSession(event)).cartId
  const seenKey = reader && `viewed-post:${reader}:${params.id}`
  const seen = seenKey && await noteInTime(useStorage('cache').hasItem(seenKey)).catch(() => false)
  if (seen) {
    // Counted already, without asking Django again.
    setResponseStatus(event, 204)
    return null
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
    // Only a view Django counted: one it refused may be tried again.
    if (seenKey) await noteInTime(useStorage('cache').setItem(seenKey, true, { ttl: SEEN_FOR_S })).catch(() => {})
    setResponseStatus(event, 204)
    return null
  }
  catch (error) {
    return handleError(event, error)
  }
})
