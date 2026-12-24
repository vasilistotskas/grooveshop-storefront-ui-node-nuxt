import { beforeEach, describe, expect, it } from 'vitest'
import handler from '~~/server/api/orders/index.post'
import { makeOrder } from '~~/test/fixtures/order'
import { backend, callRoute, jsonResponse, serveStore } from '~~/test/helpers/nitro'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'

/**
 * POST /api/orders: the checkout's order creation. Beyond the proxy it
 * carries the Meta Conversions API attribution — fbp/fbc from the
 * browser pixel's cookies and the shopper's own user agent and IP, read
 * from the request rather than trusted from the body — and it RETURNS a
 * Django 4xx body (the DRF field errors the checkout toast needs).
 */

const route = '/api/orders'
const CART_UUID = '6f1c1d8e-2a4b-4c3d-9e8f-0a1b2c3d4e5f'

const orderBody = {
  payWayId: 1,
  firstName: 'Maria',
  lastName: 'Papadopoulou',
  email: 'maria@example.com',
  street: 'Egnatias',
  streetNumber: '12',
  city: 'Thessaloniki',
  zipcode: '546 22',
  countryId: 'GR',
  phone: '+306900000000',
  termsAccepted: true,
  expectedTotal: { amount: 6300, currency: 'EUR' },
  expectedCartDigest: 'digest-of-the-cart',
  legalDocuments: [
    { slug: 'terms', contentHash: 'a'.repeat(64) },
    { slug: 'privacy', contentHash: 'b'.repeat(64) },
  ],
}

/** The order Django creates: a first order, paid on delivery. */
const createdOrder = makeOrder({ id: 7, isFirstOrder: true })

function placeOrder(options: { body?: Record<string, unknown>, headers?: Record<string, string>, remoteAddress?: string } = {}) {
  return callRoute(handler, {
    route,
    method: 'POST',
    body: options.body ?? orderBody,
    headers: options.headers,
    remoteAddress: options.remoteAddress,
  })
}

beforeEach(() => {
  serveStore(storeWithFeatures())
})

describe('POST /api/orders', () => {
  it('creates the order for the session cart with the shopper\'s identity, not the pod\'s', async () => {
    backend.reply(createdOrder)

    const response = await placeOrder({
      headers: {
        'cookie': `cart-id=${CART_UUID}`,
        'user-agent': 'Mozilla/5.0 (iPhone) Instagram 300.0',
        'cf-connecting-ip': '203.0.113.9',
        'x-origin-verify': 'edge-secret',
        'x-forwarded-host': 'evil.example',
      },
    })

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({ id: 7, uuid: createdOrder.uuid })
    const sent = backend.lastRequest
    expect(sent.method).toBe('POST')
    expect(sent.path).toBe('http://backend.test/api/v1/order')
    expect(sent.headers.get('x-cart-id')).toBe(CART_UUID)
    expect(sent.headers.get('x-forwarded-host')).toBe('shop.test')
    expect(sent.headers.get('user-agent')).toBe('Mozilla/5.0 (iPhone) Instagram 300.0')
    expect(sent.headers.get('x-real-ip')).toBe('203.0.113.9')
    expect(sent.headers.get('x-origin-verify')).toBe('edge-secret')
  })

  it('hands Django the buyer\'s refusal of marketing email', async () => {
    backend.reply(createdOrder)

    await placeOrder({ body: { ...orderBody, marketingOptOut: true } })

    expect(backend.lastRequest.body.marketingOptOut).toBe(true)
  })

  it('returns a payment in progress as Django wrote it, with the time to ask again', async () => {
    const refusal = { detail: 'Από το Django.', error: { type: 'invalid_order_data' }, code: 'payment_in_progress' }
    backend.reply(new Response(JSON.stringify(refusal), {
      status: 409,
      headers: { 'content-type': 'application/json', 'retry-after': '10' },
    }))

    const response = await placeOrder()

    expect(response.status).toBe(409)
    expect(response.body).toEqual(refusal)
    expect(response.headers.get('retry-after')).toBe('10')
  })

  it('adds the pixel cookies, user agent and client IP to meta, keeping what the browser sent', async () => {
    backend.reply(createdOrder)

    await placeOrder({
      body: { ...orderBody, meta: { event_ids: { purchase: 'evt-1' }, consent: true } },
      headers: {
        'cookie': '_fbp=fb.1.1700000000.123; theme=dark; _fbc=fb.1.1700000000.IwAR%3Dclick',
        'user-agent': 'Mozilla/5.0 (Android)',
        'cf-connecting-ip': '198.51.100.4',
      },
    })

    expect(backend.lastRequest.body.meta).toEqual({
      event_ids: { purchase: 'evt-1' },
      consent: true,
      fbp: 'fb.1.1700000000.123',
      fbc: 'fb.1.1700000000.IwAR=click',
      client_user_agent: 'Mozilla/5.0 (Android)',
      client_ip_address: '198.51.100.4',
    })
  })

  it('places the order when an unrelated cookie is not valid percent-encoding', async () => {
    // Any third-party script can set such a cookie. Decoding the whole
    // header by hand threw on it, and the shopper could not check out.
    backend.reply(createdOrder)

    const response = await placeOrder({ headers: { cookie: 'tracker=%E0%A4%A; _fbp=fb.1.1700000000.123' } })

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({ id: 7 })
    expect(backend.lastRequest.body.meta).toEqual({ fbp: 'fb.1.1700000000.123' })
  })

  it('forwards a pixel cookie it cannot decode exactly as the browser holds it', async () => {
    backend.reply(createdOrder)

    await placeOrder({ headers: { cookie: '_fbp=%E0%A4%A' } })

    expect(backend.lastRequest.body.meta).toEqual({ fbp: '%E0%A4%A' })
  })

  it('reads the click id through loose spacing and percent-encoding', async () => {
    backend.reply(createdOrder)

    await placeOrder({ headers: { cookie: ' _fbc = fb.1.1.IwAR%2Fabc ;_fbp=fb.1.1.2' } })

    expect(backend.lastRequest.body.meta).toEqual({ fbp: 'fb.1.1.2', fbc: 'fb.1.1.IwAR/abc' })
  })

  it('attributes nothing to an empty pixel cookie or a look-alike name', async () => {
    backend.reply(createdOrder)

    await placeOrder({ headers: { cookie: '_fbp=; _fbc=; x_fbp=1; _fbpx=2' } })

    expect(backend.lastRequest.body).not.toHaveProperty('meta')
  })

  it('overrides a client-supplied IP and user agent with the request\'s own', async () => {
    backend.reply(createdOrder)

    await placeOrder({
      body: { ...orderBody, meta: { client_ip_address: '6.6.6.6', client_user_agent: 'forged' } },
      headers: { 'user-agent': 'Real UA', 'cf-connecting-ip': '198.51.100.4' },
    })

    expect(backend.lastRequest.body.meta).toMatchObject({
      client_ip_address: '198.51.100.4',
      client_user_agent: 'Real UA',
    })
  })

  it.each([
    ['CF-Connecting-IP first', { 'cf-connecting-ip': '198.51.100.1', 'true-client-ip': '198.51.100.2', 'x-forwarded-for': '198.51.100.3' }, '198.51.100.1'],
    ['then True-Client-IP', { 'true-client-ip': '198.51.100.2', 'x-forwarded-for': '198.51.100.3, 10.0.0.1' }, '198.51.100.2'],
    ['then the first X-Forwarded-For hop', { 'x-forwarded-for': '198.51.100.3, 10.0.0.1' }, '198.51.100.3'],
    ['then the socket peer', {}, '10.1.2.3'],
  ])('takes the client IP from %s', async (_label, headers, expected) => {
    backend.reply(createdOrder)

    await placeOrder({ headers, remoteAddress: '10.1.2.3' })

    expect(backend.lastRequest.body.meta.client_ip_address).toBe(expected)
  })

  it('sends the body without a meta key when there is nothing to attribute', async () => {
    backend.reply(createdOrder)

    // No cookies, no user agent, no IP header, no socket peer.
    await placeOrder()

    expect(backend.lastRequest.body).not.toHaveProperty('meta')
    expect(backend.lastRequest.body).toMatchObject({ payWayId: 1, email: 'maria@example.com' })
  })

  it('forwards valid ga4 and googleAds contexts to Django', async () => {
    backend.reply(createdOrder)
    const ga4 = {
      clientId: '1234567890.1700000000',
      sessionId: '1700000123',
      adUserData: true,
      adPersonalization: false,
    }
    const googleAds = {
      gclid: 'Cj0KCQjw_abc-123',
      adUserData: true,
      adPersonalization: true,
    }

    const response = await placeOrder({ body: { ...orderBody, ga4, googleAds } })

    expect(response.status).toBe(200)
    expect(backend.lastRequest.body.ga4).toEqual(ga4)
    expect(backend.lastRequest.body.googleAds).toEqual(googleAds)
  })

  it.each([
    ['malformed ga4 clientId', { ga4: { clientId: 'GA1.1.123.456', adUserData: true, adPersonalization: true } }],
    ['malformed googleAds gclid', { googleAds: { gclid: 'bad.click/id', adUserData: true, adPersonalization: true } }],
  ])('rejects %s without calling the backend', async (_label, extra) => {
    const response = await placeOrder({ body: { ...orderBody, ...extra } })

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
  })

  describe('the Idempotency-Key header', () => {
    const KEY = '3f2b8c1e-9d4a-4e6b-8a7c-1d2e3f4a5b6c'

    it('forwards the attempt\'s key to Django, which replays the first order for a repeat', async () => {
      backend.reply(createdOrder)

      await placeOrder({ headers: { 'idempotency-key': KEY } })

      expect(backend.lastRequest.headers.get('idempotency-key')).toBe(KEY)
    })

    it('sends none when the browser sent none', async () => {
      backend.reply(createdOrder)

      await placeOrder()

      expect(backend.lastRequest.headers.has('idempotency-key')).toBe(false)
    })

    it.each(['not-a-uuid', '0000-idem-key'])('refuses the malformed key %j without creating an order', async (key) => {
      const response = await placeOrder({ headers: { 'idempotency-key': key } })

      expect(response.status).toBe(400)
      expect(backend.requests).toEqual([])
    })
  })

  it('rejects a body the order schema refuses without calling the backend', async () => {
    const response = await placeOrder({ body: { ...orderBody, email: 'not-an-email' } })

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
  })

  // Django creates an order only at a total the shopper was shown; the
  // route refuses one without it, before a request is spent on it.
  it('rejects an order without the expected total without calling the backend', async () => {
    const { expectedTotal: _total, ...withoutTotal } = orderBody
    const response = await placeOrder({ body: withoutTotal })

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
  })

  // Django refuses an order without the terms consent; so does the route,
  // before a request is spent on it.
  it('rejects an order without the terms consent without calling the backend', async () => {
    const { termsAccepted: _consent, ...withoutConsent } = orderBody
    const response = await placeOrder({ body: withoutConsent })

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
  })

  it('returns Django\'s field errors with its 4xx status, for the checkout toast', async () => {
    const fieldErrors = { phone: ['Enter a valid phone number.'] }
    backend.reply(jsonResponse(fieldErrors, 400))

    const response = await placeOrder()

    expect(response.status).toBe(400)
    expect(response.body).toEqual(fieldErrors)
    expect(response.error).toBeUndefined()
  })

  // Django judges the legal texts the shopper was shown by these hashes;
  // the route's schema must keep them, or every order goes without.
  it('forwards the versions of the legal texts the shopper was shown', async () => {
    backend.reply(createdOrder)

    await placeOrder()

    expect(backend.lastRequest.body.legalDocuments).toEqual(orderBody.legalDocuments)
  })

  it('throws a 5xx without forwarding Django\'s body', async () => {
    backend.reply(jsonResponse({ detail: 'stripe.error.APIConnectionError at /internal' }, 500))

    const response = await placeOrder({ body: { ...orderBody } })

    expect(response.status).toBe(500)
    expect(JSON.stringify(response.body)).not.toContain('stripe.error')
  })

  it.each([
    ['created', () => backend.reply(createdOrder), true],
    ['refused', () => backend.reply(jsonResponse({ phone: ['bad'] }, 400)), false],
  ])('records on the wide event whether the order was %s', async (_label, arrange, created) => {
    arrange()

    const response = await placeOrder()

    expect(response.logger.fields).toMatchObject({ order: { created } })
  })
})
