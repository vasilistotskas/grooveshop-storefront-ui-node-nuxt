import { defineEventHandler } from 'nuxt/server'

/**
 * nuxt-auth-utils' `/api/_auth/session`, answered here where the module's own
 * handler would write a session it should not.
 *
 * `GET` reads the session with `getUserSession`, which mints one and sends
 * `nuxt-auth-session` back for a request that carries none. The module's client
 * plugin calls it for every page served from the cache, so every visitor got a
 * session cookie before signing in (2026-10-15). A request without a session
 * gets the module's own answer for an empty session, `{}`, here; one with a
 * session goes on to the module's handler, which has no option to skip the
 * write.
 *
 * `DELETE` is the app's `useUserSession().clear()`: it ends the session as
 * every sign-out does (`server/utils/userSession.ts`), so an answer still on its
 * way cannot bring it back.
 *
 * First of all middleware, so it also notes when the request began.
 */
export default defineEventHandler(async (event) => {
  requestBeganAt(event)
  if (event.url.pathname !== '/api/_auth/session') return
  if (event.req.method === 'GET' && !requestHasSession(event)) return {}
  if (event.req.method === 'DELETE') {
    await endUserSession(event, 'moved', { atOnce: true })
    return { loggedOut: true }
  }
})
