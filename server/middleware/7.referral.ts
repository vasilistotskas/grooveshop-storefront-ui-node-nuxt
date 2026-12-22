import { defineEventHandler, sendRedirect, serverFetch, setCookie } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'

/**
 * Takes a friend's invitation (`?ref=<code>`) out of the address of any page
 * and keeps it in this browser until the shopper signs up
 * (`shared/constants/referral.ts`). It does so only while the store rewards
 * the invited friend (`referralTerms`): otherwise `ref` is nobody's
 * invitation and the address stays as it came.
 *
 * On the server, by a redirect, so no page is ever rendered for an address
 * holding a code, and no tracker sees it. After the canonical-host redirects,
 * so the cookie is set on the host the shopper stays on.
 *
 * The first invitation wins: a second link never replaces the one kept. A
 * signed-in shopper is already a customer, so theirs is not kept.
 */
export default defineEventHandler(async (event) => {
  if (event.req.method !== 'GET' || event.url.pathname.startsWith('/api/')) return
  const code = event.url.searchParams.get(REFERRAL_PARAM)
  if (code === null || !(await storePaysReferrals(event))) return

  if (REFERRAL_CODE_PATTERN.test(code) && !referralCodeOf(event) && !(await readUserSession(event)).user) {
    setCookie(event, REFERRAL_COOKIE, code, {
      // Not httpOnly: the sign-up page reads it to say an invitation applies.
      secure: !import.meta.dev,
      sameSite: 'lax',
      maxAge: REFERRAL_COOKIE_MAX_AGE,
      path: '/',
    })
  }

  const clean = withoutQueryParams(event.url.pathname + event.url.search, name => name === REFERRAL_PARAM)
  event.res.headers.set('cache-control', PRIVATE_CACHE_CONTROL)
  // One leading slash: `//other.host` would be a redirect off the store.
  return sendRedirect(event, clean.replace(/^[/\\]+/, '/'), 302)
})

/**
 * Whether the store pays for referrals (`referralTerms`). Read only for a
 * request that carries `ref`, through `/api/settings/public` itself: any
 * number of such requests reads Django once a minute per store, from the one
 * cache Django purges. When the settings cannot be read the page is served as
 * asked, the code still in its address for the next load.
 */
async function storePaysReferrals(event: RequestEvent): Promise<boolean> {
  const loyaltyOn = eventStoreFeature(event, 'loyalty')
  if (!loyaltyOn) return false
  try {
    // `serverFetch` forwards only the cookie and authorization headers: the
    // store and the language are what the route's cache is keyed by.
    const response = await serverFetch(event, '/api/settings/public', {
      headers: { 'host': requestTenantHost(event), 'x-language': requestLocale(event) },
    })
    if (!response.ok) throw new Error(`GET /api/settings/public answered ${response.status}`)
    const { values } = await parseDataAs(response.json(), zApiV1SettingsPublicRetrieveResponse)
    return referralTerms(values, loyaltyOn) !== null
  }
  catch (error) {
    log.warn({
      tag: 'referral',
      message: 'public settings unreadable, the invitation was not kept',
      error: error instanceof Error ? error.message : String(error),
    })
    return false
  }
}
