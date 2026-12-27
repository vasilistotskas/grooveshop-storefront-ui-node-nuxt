import { createError, getCookie, getRequestProtocol, useRuntimeConfig } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import type { UserSession } from '#auth-utils'
import { clientIdentityHeaders } from './clientIdentity'

// Responses that only carry session tokens in meta (no authenticated user data).
// Used by endpoints like /auth/code/request and /auth/webauthn/login (GET).
type PartialAllAuthResponse = {
  status: 200
  data?: Record<string, unknown>
  meta?: {
    session_token?: string
    access_token?: string
    is_authenticated?: boolean | null
  }
}

export function createHeaders(event: RequestEvent, sessionToken?: string | null, accessToken?: string | null) {
  const headers = {} as Record<string, string>

  headers['Content-Type'] = 'application/json'

  const config = useRuntimeConfig()

  // Tell Django the original request was HTTPS so SECURE_SSL_REDIRECT
  // doesn't 301 to the external domain.
  //
  // This MUST be derived from the site's public scheme, not only from
  // the incoming event: `apiBaseUrl` points at the in-cluster Service
  // (http://backend-service:80), so whenever the resolved protocol is
  // not https Django answers 301 → https://<public-host>/api/v1/... and
  // ofetch FOLLOWS it straight out of the cluster. The request then
  // comes back as whatever the public host says — a Traefik basic-auth
  // `401 Unauthorized` on staging, a Nuxt `404` in production — instead
  // of data, so product pages 404 at random (observed on both envs).
  const publicScheme = (config.public.baseUrl || '').startsWith('http://')
    ? 'http'
    : 'https'
  const requestProtocol = getRequestProtocol(event, { xForwardedProto: true })
  headers['X-Forwarded-Proto']
    = requestProtocol === 'https' ? requestProtocol : publicScheme

  // Tenant resolution: the store this request is for, so Django's
  // TenantMainMiddleware picks its schema. django-tenants sets
  // ALLOWED_HOSTS=["*"] because domain validation happens at the
  // tenant-resolution layer.
  headers['X-Forwarded-Host'] = requestTenantHost(event)

  if (sessionToken) {
    headers['X-Session-Token'] = sessionToken
  }

  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`
  }

  // Who the visitor is — client IP, proof of edge, user agent. Shared
  // with `useBackendFetch(event)` so no backend call can drop them.
  Object.assign(headers, clientIdentityHeaders(event))

  // Tell Django which language to render emails/responses in.
  // `server/middleware/1.locale.ts` sets event.context.locale to the
  // page's locale (the path prefix of a page request, or the X-Language
  // the app's fetchers state on an /api request), clamped to the tenant.
  // allauth's adapter + every Celery email task reads this header to
  // capture/override user language.
  headers['X-Language'] = requestLocale(event)

  return headers
}

/**
 * Keeps what an allauth answer says of the session: its tokens, and the account
 * once signed in. A request that did something (never a `GET`) and got new
 * tokens for it signed the shopper in, or moved their session on (a new
 * primary address revokes the old ones), so a new generation starts.
 */
export async function processAllAuthSession(event: RequestEvent, response: AllAuthResponse | PartialAllAuthResponse) {
  const { session_token: sessionToken, access_token: accessToken } = response.meta ?? {}

  // Tokens are stored exclusively in the server-side encrypted session cookie.
  // Do NOT expose them in response headers — they are only needed server-to-server.
  if (sessionToken || accessToken) {
    log.debug('auth', 'Storing tokens in encrypted session')
    if (!await storeAllAuthTokens(event, { sessionToken, accessToken })) return
  }

  if (response.data?.user && ((response.status === 200 && response.meta?.access_token) || response.meta?.is_authenticated)) {
    // Signed in: an invitation or a refusal of marketing email kept for a
    // signup has no further use. The request that signed in has already
    // carried them to Django.
    forgetReferralCode(event)
    forgetMarketingOptOut(event)
    log.debug('auth', 'Fetching user data')
    await fetchUserData(event, response as AllAuthResponse)
  }
}

/** Stores the tokens an allauth answer brought; one it left out stays. Whether they were stored: `writeUserSession`. */
export async function storeAllAuthTokens(
  event: RequestEvent,
  { sessionToken, accessToken }: { sessionToken?: string, accessToken?: string },
): Promise<boolean> {
  const { secure } = await readUserSession(event)
  const isNew = (sessionToken !== undefined && sessionToken !== secure?.sessionToken)
    || (accessToken !== undefined && accessToken !== secure?.accessToken)
  return writeUserSession(event, session => ({
    ...session,
    secure: {
      sessionToken: sessionToken ?? session.secure?.sessionToken,
      accessToken: accessToken ?? session.secure?.accessToken,
    },
  }), { starts: isNew && event.req.method !== 'GET' })
}

/**
 * Whether the request carries a session, WITHOUT creating one.
 *
 * `getUserSession` on a request with no session mints one and sends it
 * back as a `Set-Cookie` (`nuxt/server` `getSession`: "created empty and
 * sealed into the response when there is no cookie"), so reading it just to
 * find out turns every anonymous request into a sealed cookie write, and a
 * response that sets a cookie is never cached at the edge.
 */
export function requestHasSession(event: RequestEvent): boolean {
  // The name nuxt-auth-utils seals under: it declares
  // `runtimeConfig.session.name` (default `nuxt-auth-session`) so
  // NUXT_SESSION_NAME can rename the cookie at runtime.
  const { name } = useRuntimeConfig().session
  if (!name) throw new Error('runtimeConfig.session.name is not set')
  if (getCookie(event, name)) return true
  // A session written earlier in this request is its session too: the
  // tokens of a sign-in, read again to fetch the account. Its
  // sealed cookie is already on the response; a cleared session's
  // expiring `name=;` cookie is not a session.
  return event.res.headers.getSetCookie().some(cookie => cookie.startsWith(`${name}=`) && !cookie.startsWith(`${name}=;`))
}

/**
 * What the request's session holds, WITHOUT creating one: an empty
 * session when the request carries none. Every read goes through here.
 * `getUserSession` is for the writes (`userSession.ts`), because on a request
 * without one it mints a session and sends `nuxt-auth-session` back: the
 * allauth config, the cart and the blog view count did that for every visitor
 * before they signed in or added anything (2026-10-15).
 */
export async function readUserSession(event: RequestEvent): Promise<Partial<UserSession>> {
  return requestHasSession(event) ? await getUserSession(event) : {}
}

export async function getAllAuthHeaders(event: RequestEvent) {
  const session = await readUserSession(event)
  const sessionToken = session.secure?.sessionToken
  const accessToken = session.secure?.accessToken

  return createHeaders(event, sessionToken, accessToken)
}

/**
 * The access token of whoever asks a route that a guest may ask too:
 * `undefined` says a guest, and nothing else. A signed-in shopper whose session
 * lost its token is a 401, as in `requireAllAuthAccessToken`: without one Django
 * takes them for a guest, and answers with a guest's empty cart.
 */
export async function getAllAuthAccessToken(event: RequestEvent) {
  const { user, secure } = await readUserSession(event)
  return user ? requireAllAuthAccessToken(event) : secure?.accessToken
}

export async function requireAllAuthAccessToken(event: RequestEvent): Promise<string> {
  const session = await requireUserSession(event)
  const accessToken = session?.secure?.accessToken
  if (!accessToken) {
    throw createError({
      status: 401,
      statusText: 'Access token required',
    })
  }
  return accessToken
}

export async function fetchUserData(event: RequestEvent, response: AllAuthResponse) {
  const config = useRuntimeConfig()
  const token = response.meta?.access_token
  let headers: Record<string, string>
  if (response.meta?.is_authenticated && !token) {
    // getAllAuthHeaders → createHeaders, which already sets the
    // tenant-aware X-Forwarded-Host: the store this request is for.
    headers = await getAllAuthHeaders(event)
  }
  else {
    headers = {
      'X-Forwarded-Proto': getRequestProtocol(event, { xForwardedProto: true }),
      // Tenant resolution: the store this request is for, so Django's
      // TenantMainMiddleware picks the right schema, as createHeaders() does.
      'X-Forwarded-Host': requestTenantHost(event),
      'X-Language': requestLocale(event),
    }
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }
  }
  const user = await useBackendFetch(event)(`${config.apiBaseUrl}/user/account/${response.data.user.id}`, {
    method: 'GET',
    headers,
  })

  const userResponse = await parseDataAs(user, zUserDetails)
  // The account whole, never merged into the one before: no stale field (an
  // old email, a key no longer in the answer) outlives it.
  await writeUserSession(event, session => ({ ...session, user: userResponse }))
  return userResponse
}
