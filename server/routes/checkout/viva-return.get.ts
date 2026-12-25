import { FetchError } from 'ofetch'
import * as z from 'zod'
import { defineEventHandler, getValidatedQuery, sendRedirect, useRuntimeConfig } from 'nuxt/server'

// Viva Smart Checkout redirects the customer to the portal-configured
// success/failure URL and appends (per developer.viva.com → Smart
// Checkout integration):
//
// Multi-tenant note: Viva's ``POST /checkout/v2/orders`` only accepts a
// single per-order ``urlFail`` — there is no per-order success URL field.
// Each tenant's Viva merchant portal source success URL must therefore be
// configured (manually, per tenant, as an ops step) to point at that
// tenant's own primary domain, e.g.
// ``https://<tenant-primary-domain>/{locale}/checkout/viva-return``, so
// the redirect below lands back on the originating tenant.
//   t       transaction id (UUID) — may be ABSENT on failed payments
//   s       the 16-digit order code of the payment order
//   lang    ISO 639 language of the destination page
//   eventId int32 Viva event code (e.g. 10051 = insufficient funds)
//   eci     Electronic Commerce Indicator (3DS outcome)
//
// This server route translates those params into the order UUID via
// the public ``/order/viva_return`` endpoint (``t`` → payment_id once
// the webhook has landed, ``s`` → the viva_order_code stored at
// session creation — so it resolves during the browser-vs-webhook
// race) and 302s the customer to the canonical success page. The
// success page reads ``s`` (``fromViva``) to kick off its
// payment-status polling.
//
// It is a GET that settles: for an order still unpaid Django reads Viva and
// books the payment before it answers, so it has a write's time.
//
// The shopper has just paid. Only Django's own "no such payment" (its 400 and
// 404) sends them to the cart with "we could not find your order"; whatever
// else kept the answer from us (the time was up, Django was down, too many
// asked) says nothing about the payment, so `/checkout/checking` says that it
// is still being checked and leads back here.
//
// The address is one for every language, so each redirect goes to the language
// the shopper left the store in (`inPaymentLanguage`).
//
// Django answers one of two things, an order or a gift-card purchase,
// published as a oneOf discriminated on `kind`
// (`zVivaReturnLookupResponse`). An answer that fits neither is no
// answer, never a redirect to `/checkout/success/undefined`.

/** Django's answers that name no payment of this store. */
const NO_SUCH_PAYMENT = [400, 404]

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const backendFetch = useBackendFetch(event)
  const query = await getValidatedQuery(event, z.object({
    t: z.string().max(64).optional(),
    s: z.string().max(64).optional(),
  }).loose())

  const transactionId = query.t
  const orderCode = query.s

  if (!transactionId && !orderCode) {
    log.warn('vivaReturn', 'redirect landed without t or s params')
    return sendRedirect(event, inPaymentLanguage(event, '/cart?paymentError=lookup'))
  }

  const payment = new URLSearchParams()
  if (orderCode) payment.set('s', orderCode)
  if (transactionId) payment.set('t', transactionId)

  try {
    const result = await backendFetch(
      `${config.apiBaseUrl}/order/viva_return`,
      { query: { t: transactionId, s: orderCode }, timeout: WRITE_LIMIT_MS },
    )

    const parsed = await parseDataAs(result, zVivaReturnLookupResponse)

    // A Smart Checkout return can also resolve to a gift-card
    // PURCHASE (not an order — purchases share the same static
    // portal return URL). Those land on the gift-card result page,
    // which polls purchase-status until the webhook settles it.
    if (parsed.kind === 'gift_card_purchase') {
      log.info({
        tag: 'vivaReturn',
        message: 'resolved gift-card purchase, forwarding to result page',
        purchaseUuid: parsed.purchaseUuid,
        purchaseStatus: parsed.purchaseStatus,
      })
      return sendRedirect(
        event,
        inPaymentLanguage(event, `/gift-cards/success?purchase=${parsed.purchaseUuid}`),
      )
    }

    log.info({
      tag: 'vivaReturn',
      message: 'resolved order, forwarding to success page',
      orderId: parsed.id,
      paymentStatus: parsed.paymentStatus,
      via: transactionId ? 't' : 's',
    })

    return sendRedirect(
      event,
      inPaymentLanguage(event, `/checkout/success/${parsed.uuid}?${payment}`),
    )
  }
  catch (error: unknown) {
    log.error({
      action: 'vivaReturn:resolveOrder',
      error,
      transactionId,
      orderCode,
    })
    const refused = error instanceof FetchError && NO_SUCH_PAYMENT.includes(error.status ?? 0)
    return sendRedirect(event, inPaymentLanguage(event, refused ? '/cart?paymentError=lookup' : `/checkout/checking?${payment}`))
  }
})
