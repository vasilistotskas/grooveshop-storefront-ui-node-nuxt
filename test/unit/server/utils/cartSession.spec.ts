import type { RequestEvent } from 'nuxt/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  clearCartSession,
  getCartHeaders,
  getCartSession,
  handleCartResponse,
  updateCartSession,
  useCartSession,
} from '~~/server/utils/cartSession'
import { storeAllAuthTokens } from '~~/server/utils/auth'
import { endUserSession, requestBeganAt } from '~~/server/utils/userSession'
import { createRequestEvent, testSession } from '~~/test/helpers/nitro'
import type { TestRequest } from '~~/test/helpers/nitro'

/**
 * The cart id lives in a cookie of its own, `cart-id`. A "next request" is a
 * new event carrying what the previous response set, as a browser would send it.
 */
const CART_A = '11111111-1111-4111-8111-111111111111'
const CART_B = '22222222-2222-4222-8222-222222222222'

function cartCookie(event: RequestEvent): string | undefined {
  return event.res.headers.getSetCookie().filter(cookie => cookie.startsWith('cart-id=')).at(-1)
}

/** The next request of a browser that received `previous`'s cart. */
function nextRequest(previous: RequestEvent, req: TestRequest = {}): RequestEvent {
  const pair = cartCookie(previous)?.split(';')[0] ?? previous.req.headers.get('cookie')
  const cookie = pair && pair !== 'cart-id=' ? pair : ''
  return createRequestEvent({ ...req, headers: { ...(cookie ? { cookie } : {}), ...req.headers } })
}

/** A visitor who already has the cart `cartId`. */
async function visitorWithCart(cartId: string, req: TestRequest = {}): Promise<RequestEvent> {
  const first = createRequestEvent()
  await updateCartSession(first, { cartId })
  return nextRequest(first, req)
}

describe('cart session', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('has no cart for a new visitor', async () => {
    await expect(getCartSession(createRequestEvent())).resolves.not.toHaveProperty('cartId')
  })

  it('keeps the cart id in its own cookie for 30 days, out of the page\'s reach', async () => {
    const event = createRequestEvent()

    await updateCartSession(event, { cartId: CART_A })

    expect(cartCookie(event)).toBe(`cart-id=${CART_A}; Max-Age=2592000; Path=/; HttpOnly; Secure; SameSite=Lax`)
    expect((await getCartSession(nextRequest(event))).cartId).toBe(CART_A)
  })

  it('reads the cart written earlier in the same request', async () => {
    const event = await visitorWithCart(CART_A)

    await updateCartSession(event, { cartId: CART_B })
    expect((await getCartSession(event)).cartId).toBe(CART_B)

    await clearCartSession(event)
    await expect(getCartSession(event)).resolves.toEqual({})
  })

  // The session is written whole, as the request read it when it began: a
  // cart that was slow put the shopper of before the sign-in or sign-out back.
  it('never writes the shopper\'s session', async () => {
    testSession.set({ user: { id: 7 } })
    const event = await visitorWithCart(CART_A)

    await getCartSession(event)
    await handleCartResponse(event, { uuid: CART_B })
    await clearCartSession(event)

    expect(event.res.headers.getSetCookie().filter(cookie => !cookie.startsWith('cart-id='))).toEqual([])
    expect(testSession.data).toEqual({ user: { id: 7 } })
  })

  it('leaves the cart of now alone when the shopper it was asked for has left', async () => {
    // In the very same millisecond, even.
    vi.useFakeTimers({ toFake: ['Date'] })
    testSession.set({ user: { id: 7 }, secure: { sessionToken: 'st' } })
    const late = await visitorWithCart(CART_A)
    requestBeganAt(late)
    await endUserSession(createRequestEvent(), 'moved')
    testSession.set({ user: { id: 7 }, secure: { sessionToken: 'st' } })

    await handleCartResponse(late, { uuid: CART_B })

    expect(cartCookie(late)).toBeUndefined()
  })

  it('keeps the cart of a shopper whose session a read found renamed meanwhile', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    testSession.set({ user: { id: 7 }, secure: { sessionToken: 'st' } })
    const late = await visitorWithCart(CART_A)
    requestBeganAt(late)
    await storeAllAuthTokens(createRequestEvent(), { status: 200, meta: { session_token: 'renamed' } })
    testSession.set({ user: { id: 7 }, secure: { sessionToken: 'st' } })

    await handleCartResponse(late, { uuid: CART_B })

    expect(cartCookie(late)).toMatch(`cart-id=${CART_B};`)
  })

  it('ignores a cookie that is not a UUID', async () => {
    const event = createRequestEvent({ headers: { cookie: 'cart-id=1%20OR%201=1' } })

    await expect(getCartSession(event)).resolves.not.toHaveProperty('cartId')
  })

  it('clearing the cart removes its cookie, so the next request has none', async () => {
    const withCart = await visitorWithCart(CART_A)

    await clearCartSession(withCart)

    expect(cartCookie(withCart)).toMatch(/^cart-id=;.*Max-Age=0/)
    await expect(getCartSession(nextRequest(withCart))).resolves.not.toHaveProperty('cartId')
  })

  describe('handleCartResponse', () => {
    it('adopts the cart uuid the backend answered with', async () => {
      const withCart = await visitorWithCart(CART_A)

      await handleCartResponse(withCart, { uuid: CART_B, items: [] })

      expect((await getCartSession(nextRequest(withCart))).cartId).toBe(CART_B)
    })

    it.each([
      ['no uuid', { id: 1 }],
      ['a malformed uuid', { uuid: 'not-a-uuid' }],
      ['an empty uuid', { uuid: '' }],
      ['a non-object', 'ok'],
      ['null', null],
    ])('keeps the current cart for a response with %s', async (_label, response) => {
      const withCart = await visitorWithCart(CART_A)

      await handleCartResponse(withCart, response)

      expect((await getCartSession(nextRequest(withCart))).cartId).toBe(CART_A)
    })
  })

  describe('getCartHeaders', () => {
    it('addresses the tenant of the request, never a spoofed X-Forwarded-Host, in the page locale', async () => {
      const headers = await getCartHeaders(createRequestEvent({
        host: 'webside.gr',
        headers: { 'x-forwarded-host': 'evil.example', 'x-forwarded-proto': 'https' },
        context: { locale: 'en' },
      }))

      expect(headers).toEqual({ 'X-Forwarded-Proto': 'https', 'X-Forwarded-Host': 'webside.gr', 'X-Language': 'en' })
    })

    it('sends the cart and the signed-in user token', async () => {
      testSession.set({ secure: { accessToken: 'knox-1' } })
      const withCart = await visitorWithCart(CART_A)

      const headers = await getCartHeaders(withCart)

      expect(headers['X-Cart-Id']).toBe(CART_A)
      expect(headers['Authorization']).toBe('Bearer knox-1')
      expect(headers['X-Language']).toBe('el')
    })
  })

  it('useCartSession binds the same operations to one event', async () => {
    const event = createRequestEvent()
    const cart = useCartSession(event)

    await cart.handleCartResponse({ uuid: CART_A })
    expect((await cart.getSession()).cartId).toBe(CART_A)
    expect((await cart.getCartHeaders())['X-Cart-Id']).toBe(CART_A)

    await cart.clearSession()
    expect(cartCookie(event)).toMatch(/Max-Age=0/)
  })
})
