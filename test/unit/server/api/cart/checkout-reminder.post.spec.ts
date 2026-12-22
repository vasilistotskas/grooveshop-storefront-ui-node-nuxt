import { describe, expect, it } from 'vitest'
import handler from '~~/server/api/cart/checkout-reminder.post'
import { checkoutReminderConsentText } from '~~/shared/i18n/checkoutReminderConsent'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { backend, callRoute, jsonResponse } from '~~/test/helpers/nitro'

/**
 * POST /api/cart/checkout-reminder: a guest ticked the reminder box. The
 * consent sentence Django records is the storefront's own, in the
 * request's language.
 */

const route = '/api/cart/checkout-reminder'
const CART_UUID = '6f1c1d8e-2a4b-4c3d-9e8f-0a1b2c3d4e5f'
const ticked = { email: 'maria@example.com', consent: true }

function tick(body: unknown = ticked, locale?: 'en') {
  return callRoute(handler, {
    route,
    url: route,
    method: 'POST',
    body,
    headers: { cookie: `cart-id=${CART_UUID}` },
    context: {
      tenant: validTenantConfig('shop.test', { availableLocales: ['el', 'en'] }),
      ...(locale ? { locale } : {}),
    },
  })
}

describe('POST /api/cart/checkout-reminder', () => {
  it('records the address on the session cart with the box\'s sentence', async () => {
    backend.reply(new Response(null, { status: 204 }))

    const response = await tick()

    expect(response.status).toBe(204)
    const sent = backend.lastRequest
    expect(sent.path).toBe('http://backend.test/api/v1/cart/checkout-reminder')
    expect(sent.method).toBe('POST')
    expect(sent.headers.get('x-cart-id')).toBe(CART_UUID)
    expect(sent.body).toEqual({ ...ticked, consentText: checkoutReminderConsentText('el') })
  })

  it('records the sentence in the language of the page', async () => {
    backend.reply(new Response(null, { status: 204 }))

    await tick(ticked, 'en')

    expect(backend.lastRequest.headers.get('x-language')).toBe('en')
    expect(backend.lastRequest.body).toMatchObject({ consentText: checkoutReminderConsentText('en') })
  })

  it('never records a sentence the browser sent', async () => {
    backend.reply(new Response(null, { status: 204 }))

    await tick({ ...ticked, consentText: 'anything' })

    expect(backend.lastRequest.body).toEqual({ ...ticked, consentText: checkoutReminderConsentText('el') })
  })

  it('refuses a body that is not an address without calling Django', async () => {
    const response = await tick({ email: 'maria', consent: true })

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
  })

  it('returns Django\'s refusal with its 4xx status', async () => {
    const refusal = { detail: 'Too many requests.' }
    backend.reply(jsonResponse(refusal, 429))

    const response = await tick()

    expect(response.status).toBe(429)
    expect(response.body).toEqual(refusal)
  })
})
