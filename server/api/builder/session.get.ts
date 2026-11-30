import { defineEventHandler } from 'nuxt/server'

/**
 * Who is signed in to the page builder on this host: `{ session: { staff, expiresAt } }`
 * when a live staff session is present, or `{ session: null }` when there is none
 * (no cookie, or an expired or unreadable cookie, which `readBuilderSession` clears).
 * Always 200 so a signed-out visit to the editor does not log a 401 in the browser.
 * The editor asks when it opens without a ticket (a reload, a second tab). Never the
 * token, never cached.
 */
export default defineEventHandler(async (event) => {
  try {
    const session = await readBuilderSession(event)
    event.res.headers.set('Cache-Control', 'private, no-store')
    return {
      session: session ? { staff: session.staff, expiresAt: session.expiresAt } : null,
    } satisfies BuilderSessionAnswer
  }
  catch (error) {
    return handleError(event, error)
  }
})
