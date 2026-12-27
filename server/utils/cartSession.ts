import { deleteCookie, getCookie, getRequestProtocol, setCookie } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'

interface CartSessionData {
  // Cart UUID — the public identifier on the X-Cart-Id header. Switched
  // from the sequential integer PK so the namespace is non-enumerable
  // (M18 in MULTI_TENANT_AUDIT.md).
  cartId?: string
}

/**
 * The cart's cookie, apart from the shopper's session: a cart is read and
 * changed all the time, and each answer sends the cookie back. In the session
 * it carried the shopper of when the request began along, and a cart that was
 * slow signed them in or out again (#874). The value is only a key: Django
 * matches it to a guest's cart, never to an account's.
 */
const CART_COOKIE = 'cart-id'
const CART_COOKIE_MAX_AGE = 60 * 60 * 24 * 30

// RFC 4122 UUID format — accept hyphenated lowercase or uppercase. The
// backend rejects malformed values at the serializer layer too, but
// validating here keeps a corrupt cookie from being echoed back into
// every outbound request.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function isValidCartUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value)
}

/** The visitor's cart: the one written earlier in this request, else the one the browser sent. */
export async function getCartSession(event: RequestEvent): Promise<CartSessionData> {
  const written = event.res.headers.getSetCookie().findLast(cookie => cookie.startsWith(`${CART_COOKIE}=`))
  const cartId = written === undefined
    ? getCookie(event, CART_COOKIE)
    : written.slice(CART_COOKIE.length + 1).split(';')[0]
  return isValidCartUuid(cartId) ? { cartId } : {}
}

export async function updateCartSession(event: RequestEvent, { cartId }: CartSessionData): Promise<void> {
  if (cartId === undefined) {
    deleteCookie(event, CART_COOKIE, { path: '/' })
    return
  }
  if (!isValidCartUuid(cartId)) return
  // The cart of the shopper before: theirs went with their session.
  if (await sessionMovedMeanwhile(event)) return
  setCookie(event, CART_COOKIE, cartId, {
    httpOnly: true,
    secure: !import.meta.dev,
    sameSite: 'lax',
    maxAge: CART_COOKIE_MAX_AGE,
    path: '/',
  })
}

/**
 * What names the visitor's cart to Django: the guest cart's UUID
 * (`X-Cart-Id`) and the signed-in shopper's access token
 * (`Authorization`), whichever the request has. Empty for a visitor with
 * neither, whose request Django answers without a cart. A sign-in that lost its
 * token is a 401 (`getAllAuthAccessToken`).
 */
export async function getCartIdentityHeaders(event: RequestEvent): Promise<Record<string, string>> {
  const { cartId } = await getCartSession(event)
  const accessToken = await getAllAuthAccessToken(event)
  const headers: Record<string, string> = {}

  if (cartId) {
    headers['X-Cart-Id'] = String(cartId)
  }

  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`
  }

  return headers
}

export async function getCartHeaders(event: RequestEvent): Promise<Record<string, string>> {
  return {
    'X-Forwarded-Proto': getRequestProtocol(event, { xForwardedProto: true }),
    // Tenant resolution — prefer the actual request host so cart
    // operations hit the caller's tenant schema. Falls back to the
    // configured Django hostname outside request context.
    'X-Forwarded-Host': requestTenantHost(event),
    'X-Language': requestLocale(event),
    ...await getCartIdentityHeaders(event),
  }
}

export async function handleCartResponse(event: RequestEvent, response: unknown): Promise<void> {
  if (
    response
    && typeof response === 'object'
    && 'uuid' in response
    && isValidCartUuid(response.uuid)
  ) {
    await updateCartSession(event, { cartId: response.uuid })
  }
}

export async function clearCartSession(event: RequestEvent): Promise<void> {
  await updateCartSession(event, { cartId: undefined })
}

export const useCartSession = (event: RequestEvent) => {
  return {
    getSession: () => getCartSession(event),
    updateSession: (updates: CartSessionData) => updateCartSession(event, updates),
    getCartHeaders: () => getCartHeaders(event),
    handleCartResponse: (response: unknown) => handleCartResponse(event, response),
    clearSession: () => clearCartSession(event),
  }
}
