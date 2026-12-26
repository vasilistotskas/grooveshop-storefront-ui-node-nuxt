import { beforeEach, describe, expect, it } from 'vitest'
import giftCard from '~~/server/api/giftcard/purchase.post'
import checkoutSession from '~~/server/api/orders/[id]/create-checkout-session.post'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'
import { backend, callRoute, jsonResponse, serveStore } from '~~/test/helpers/nitro'

/**
 * A shopper who leaves for Viva's page comes back to one address, whatever
 * language they left in: both routes that open that page keep it for the return
 * (`viva-return.get.spec.ts` holds what the return does with it).
 */
const UUID = '6f1c1d8e-2a4b-4c3d-9e8f-0a1b2c3d4e5f'
const URLS = { successUrl: 'https://shop.test/en/checkout/success/x', cancelUrl: 'https://shop.test/en/checkout' }
const CHECKOUT = { checkoutUrl: 'https://demo.vivapayments.test/web/checkout?ref=1', currency: 'EUR' }

/** Django takes no purchase without the versions the buyer was shown. */
const LEGAL_DOCUMENTS = [
  { slug: 'terms', contentHash: 'a'.repeat(64) },
  { slug: 'privacy', contentHash: 'b'.repeat(64) },
]

const opens = [
  ['an order\'s payment page', (locale: string) => callRoute(checkoutSession, {
    route: '/api/orders/:id/create-checkout-session', url: `/api/orders/5/create-checkout-session?uuid=${UUID}`, method: 'POST', body: URLS, context: { locale },
  }), { ...CHECKOUT, sessionId: '1', status: 'created', amount: '10.00', expiresAt: '2099-01-01T00:00:00Z' }],
  ['a gift card\'s payment page', (locale: string) => callRoute(giftCard, {
    route: '/api/giftcard/purchase', method: 'POST', body: { amount: 50, buyerEmail: 'a@b.gr', recipientEmail: 'c@d.gr', legalDocuments: LEGAL_DOCUMENTS }, context: { locale },
  }), { ...CHECKOUT, purchaseUuid: UUID, amount: 50 }],
] as const

beforeEach(() => {
  serveStore(storeWithFeatures())
})

describe.each(opens)('opening %s', (_name, open, answer) => {
  it('keeps the page\'s language for the return from Viva', async () => {
    backend.reply({ ...answer, provider: 'viva_wallet' })

    const response = await open('en')

    expect(response.status).toBe(200)
    expect(response.headers.getSetCookie()).toEqual(['payment_language=en; Max-Age=86400; Path=/checkout/viva-return; HttpOnly; Secure; SameSite=Lax'])
  })

  it.each([
    ['Stripe, which returns to the page\'s own address', () => ({ ...answer, provider: 'stripe' }), 200],
    ['a refusal', () => jsonResponse({ detail: 'x' }, 400), 400],
  ])('keeps nothing for %s', async (_case, reply, status) => {
    backend.reply(reply())

    const response = await open('en')

    expect(response.status).toBe(status)
    expect(response.headers.getSetCookie()).toEqual([])
  })
})
