/**
 * A store's own redirects (Django's `redirects` app), answered only where the
 * store would answer 404, so one never hides a live page.
 *
 * A 404 leaves Nitro by two doors. A page's is rendered and returned like
 * any page (Nuxt renders errors inline), so it passes `beforeResponse`. One
 * that is thrown (a route, a file, a payload) goes to Nitro's error handler:
 * `onError` is wrapped, as `redirect-errors.ts` does, so a redirected address
 * is neither logged as an error nor handed to the error page.
 *
 * The answer is `private, max-age=3600`: without a header Cloudflare keeps a
 * 301 for two hours and a browser for as long as it likes, and a file-like
 * address would carry its route rule's one-year one.
 */
import { getResponseStatus, sendRedirect, setResponseHeader, setResponseStatus } from 'h3'
import type { H3Event } from 'h3'
import { defineNitroPlugin } from 'nitropack/runtime'

const REDIRECT_CACHE_CONTROL = 'private, max-age=3600'

/** The app's own addresses, which no old link or previous site names. */
const OWN_PATHS = /^\/(?:api\/|_nuxt\/|_ipx\/|__)/

async function redirectFor(event: H3Event): Promise<Redirect | null> {
  const tenant = event.context.tenant
  if (!tenant || (event.method !== 'GET' && event.method !== 'HEAD')) return null
  // The address as it was asked for: a cached route drops the ad tags from
  // `event.path` before it renders (`tracking-params.ts`).
  const asked = String(event.context.askedPath ?? event.path)
  if (OWN_PATHS.test(asked)) return null

  let redirects: RedirectMap
  try {
    redirects = await readRedirectMap(requestTenantHost(event))
  }
  catch (error) {
    log.warn({
      tag: 'redirects',
      message: 'the redirects of the store could not be read, the page stays not found',
      error: error instanceof Error ? error.message : String(error),
    })
    return null
  }

  const found = findRedirect(redirects, asked, tenantAllowedLocales(tenant))
  return found && isStorePath(found.location) ? found : null
}

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('request', (event) => {
    event.context.askedPath = event.path
  })

  nitroApp.hooks.hook('beforeResponse', async (event, response) => {
    if (getResponseStatus(event) !== 404) return
    const found = await redirectFor(event)
    if (!found) return
    setResponseStatus(event, found.status)
    setResponseHeader(event, 'location', found.location)
    setResponseHeader(event, 'cache-control', REDIRECT_CACHE_CONTROL)
    response.body = ''
  })

  const { options } = nitroApp.h3App
  const handleError = options.onError
  options.onError = async (error, event) => {
    const found = error.statusCode === 404 ? await redirectFor(event) : null
    if (!found) return handleError?.(error, event)
    setResponseHeader(event, 'cache-control', REDIRECT_CACHE_CONTROL)
    return sendRedirect(event, found.location, found.status)
  }
})
