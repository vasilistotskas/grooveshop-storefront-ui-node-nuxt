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
import { getResponseStatus, removeResponseHeader, sendRedirect, setResponseHeader, setResponseStatus } from 'h3'
import type { H3Event } from 'h3'
import { defineNitroPlugin } from 'nitropack/runtime'

const REDIRECT_CACHE_CONTROL = 'private, max-age=3600'

/** The app's own addresses, which no old link or previous site names. */
const OWN_PATHS = /^\/(?:api\/|_nuxt\/|_ipx\/|__)/

/**
 * The redirect is not the page it replaces: the 404's validators would let a
 * browser or a crawler revalidate its way back to an old target with a 304.
 */
function asRedirect(event: H3Event): void {
  removeResponseHeader(event, 'etag')
  removeResponseHeader(event, 'last-modified')
  setResponseHeader(event, 'cache-control', REDIRECT_CACHE_CONTROL)
}

async function redirectFor(event: H3Event): Promise<Redirect | null> {
  const asked = event.context.askedUrl
  if (!asked || (event.method !== 'GET' && event.method !== 'HEAD')) return null
  const pathname = asked.split(/[?#]/, 1)[0]!
  if (OWN_PATHS.test(asked) || isTenantFreePath(pathname)) return null
  // A path the tenant middleware lets through without resolving the store (a
  // `.md` address, an old favicon) still belongs to one.
  const tenant = event.context.tenant ?? (await requestTenantResult(event)).config
  if (!tenant) return null

  let redirects: RedirectMap
  try {
    const host = requestTenantHost(event)
    redirects = await readRedirectMap(host, await readRedirectEpoch(host))
  }
  catch (error) {
    // Every 404 asks, so an outage of the storage or of Django would say it once for each.
    warnRepeating(`redirects:${tenant.schemaName}`, error, {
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
  // The address as it was asked for, still encoded: h3 decodes `event.path`,
  // so an encoded `?` in it would read as a query, and a cached route drops
  // the ad tags from it before it renders (`tracking-params.ts`).
  nitroApp.hooks.hook('request', (event) => {
    event.context.askedUrl = event.node.req.url
  })

  nitroApp.hooks.hook('beforeResponse', async (event, response) => {
    if (getResponseStatus(event) !== 404) return
    const found = await redirectFor(event)
    if (!found) return
    asRedirect(event)
    setResponseStatus(event, found.status)
    setResponseHeader(event, 'location', found.location)
    response.body = ''
  })

  const { options } = nitroApp.h3App
  const handleError = options.onError
  options.onError = async (error, event) => {
    const found = error.statusCode === 404 ? await redirectFor(event) : null
    if (!found) return handleError?.(error, event)
    asRedirect(event)
    return sendRedirect(event, found.location, found.status)
  }
})
