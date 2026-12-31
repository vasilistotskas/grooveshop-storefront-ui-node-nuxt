import { z } from 'zod'
import { useRuntimeConfig } from 'nuxt/server'

export default defineAllAuthHandler(async (event, parse) => {
  const config = useRuntimeConfig()
  const wideLog = event.context.log
  wideLog?.set({ auth: { method: 'logout' } })
  try {
    const headers = await getAllAuthHeaders(event)
    const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/auth/session`, {
      method: 'DELETE',
      headers,
    })
    // The document gives this operation no 2xx: allauth answers 401 once the
    // session is gone.
    return await parse(response, z.unknown())
  }
  catch (error) {
    await handleAllAuthError(event, error)
  }
  finally {
    // The cart goes with the session, unless a sign-in has taken its place
    // meanwhile: the cart is then the next shopper's. Even when the session
    // cannot be cleared, no cart of theirs stays behind.
    const ended = await endUserSession(event, 'moved').catch((error) => {
      log.warn({ tag: 'auth', message: 'Clearing the session on sign-out failed', error })
      return true
    })
    if (ended) await clearCartSession(event)
  }
})
