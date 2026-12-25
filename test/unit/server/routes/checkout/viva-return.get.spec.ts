import { describe, expect, it, vi } from 'vitest'
import handler from '~~/server/routes/checkout/viva-return.get'
import { backend, callRoute, jsonResponse, log } from '~~/test/helpers/nitro'
import { backendFetch } from '~~/test/helpers/nitro/runtime'

/**
 * GET /checkout/viva-return: where Viva Smart Checkout sends the shopper
 * after paying. The route turns Viva's `t` (transaction) / `s` (order
 * code) into the order — or gift-card purchase — through Django's public
 * lookup and redirects to the page that polls its payment status. A
 * payment Django does not know lands on the cart with
 * `paymentError=lookup`. Any other failure says nothing about a payment the
 * shopper may have just made: it lands on `/checkout/checking`, which says
 * so and leads back here.
 */

const route = '/checkout/viva-return'
const ORDER_UUID = '11111111-2222-4333-8444-555555555555'
const PURCHASE_UUID = '99999999-8888-4777-8666-555555555555'
const TRANSACTION = 'b1a2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d'
const ORDER_CODE = '1234567890123456'

const land = (query: string, headers?: Record<string, string>) =>
  callRoute(handler, { route, url: `${route}${query}`, headers })

const LOOKUP_FAILED = '/cart?paymentError=lookup'
const STILL_CHECKING = `/checkout/checking?s=${ORDER_CODE}&t=${TRANSACTION}`
const ORDER_ANSWER = { kind: 'order', id: 7, uuid: ORDER_UUID, status: 'PENDING', paymentStatus: 'COMPLETED' }
const PURCHASE_ANSWER = { kind: 'gift_card_purchase', purchaseUuid: PURCHASE_UUID, purchaseStatus: 'PENDING' }

describe('GET /checkout/viva-return', () => {
  it('asks Django about the payment as the caller\'s store', async () => {
    backend.reply(ORDER_ANSWER)

    await land(`?t=${TRANSACTION}&s=${ORDER_CODE}`, { 'x-forwarded-host': 'evil.example' })

    const sent = backend.lastRequest
    expect(sent.path).toBe('http://backend.test/api/v1/order/viva_return')
    expect(sent.query).toEqual({ t: TRANSACTION, s: ORDER_CODE })
    expect(sent.headers.get('x-forwarded-host')).toBe('shop.test')
  })

  it.each([
    ['both params', `?t=${TRANSACTION}&s=${ORDER_CODE}`, `/checkout/success/${ORDER_UUID}?s=${ORDER_CODE}&t=${TRANSACTION}`],
    ['only the order code (the webhook has not landed)', `?s=${ORDER_CODE}`, `/checkout/success/${ORDER_UUID}?s=${ORDER_CODE}`],
    ['only the transaction', `?t=${TRANSACTION}`, `/checkout/success/${ORDER_UUID}?t=${TRANSACTION}`],
  ])('redirects an order payment with %s to its success page', async (_label, query, location) => {
    backend.reply(ORDER_ANSWER)

    const response = await land(query)

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe(location)
  })

  it('sends a gift-card purchase to the gift-card result page', async () => {
    backend.reply(PURCHASE_ANSWER)

    const response = await land(`?t=${TRANSACTION}&s=${ORDER_CODE}`)

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe(`/gift-cards/success?purchase=${PURCHASE_UUID}`)
  })

  it('sends a return with neither param to the cart without asking Django', async () => {
    const response = await land('')

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe(LOOKUP_FAILED)
    expect(backend.requests).toEqual([])
    expect(log.warn).toHaveBeenCalled()
  })

  it.each([400, 404])('sends the shopper to the cart when Django answers that it knows no such payment (%i)', async (status) => {
    backend.reply(jsonResponse({ detail: 'Not found.' }, status))

    const response = await land(`?s=${ORDER_CODE}`)

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe(LOOKUP_FAILED)
    expect(log.error).toHaveBeenCalledWith(expect.objectContaining({ action: 'vivaReturn:resolveOrder', orderCode: ORDER_CODE }))
  })

  it.each([
    ['its time is up', () => {
      vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort(new DOMException('', 'TimeoutError')))
      backendFetch.mockImplementation(async (_input, init) => {
        throw init!.signal!.reason
      })
    }],
    ['Django is unreachable', () => backend.reply(() => {
      throw new TypeError('fetch failed')
    })],
    ['Django fails', () => backend.reply(jsonResponse({ detail: 'x' }, 500))],
    ['too many asked', () => backend.reply(jsonResponse({ detail: 'x' }, 429))],
  ])('says the payment is still being checked when %s', async (_label, arrange) => {
    arrange()

    const response = await land(`?t=${TRANSACTION}&s=${ORDER_CODE}`)

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe(STILL_CHECKING)
    expect(log.error).toHaveBeenCalledWith(expect.objectContaining({ action: 'vivaReturn:resolveOrder', orderCode: ORDER_CODE }))
  })

  it.each([
    ['an order with no uuid', { kind: 'order', id: 7 }],
    ['a gift-card purchase with no purchase uuid', { kind: 'gift_card_purchase', purchaseStatus: 'PENDING' }],
    ['an order with no payment status', { kind: 'order', id: 7, uuid: ORDER_UUID, status: 'PENDING' }],
    ['a kind the contract does not publish', { kind: 'refund', uuid: ORDER_UUID }],
    ['no kind at all', { id: 7, uuid: ORDER_UUID, status: 'PENDING', paymentStatus: 'COMPLETED' }],
    ['an order whose uuid is none', { kind: 'order', id: 7, uuid: 'not-a-uuid', status: 'PENDING', paymentStatus: 'COMPLETED' }],
  ])('says the payment is still being checked when Django answers %s', async (_label, answer) => {
    // The contract is a oneOf on `kind`: an answer that fits neither
    // branch must never become /checkout/success/undefined.
    backend.reply(answer)

    const response = await land(`?t=${TRANSACTION}&s=${ORDER_CODE}`)

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe(STILL_CHECKING)
    expect(log.error).toHaveBeenCalledWith(expect.objectContaining({ action: 'vivaReturn:resolveOrder', orderCode: ORDER_CODE }))
  })

  describe('the language the shopper left the store in', () => {
    const english = { cookie: 'payment_language=en' }

    it.each([
      ['an order', ORDER_ANSWER, `/en/checkout/success/${ORDER_UUID}?s=${ORDER_CODE}`],
      ['a gift card', PURCHASE_ANSWER, `/en/gift-cards/success?purchase=${PURCHASE_UUID}`],
      ['a payment Django does not know', () => jsonResponse({ detail: 'x' }, 404), '/en/cart?paymentError=lookup'],
      ['no answer', () => jsonResponse({ detail: 'x' }, 503), `/en/checkout/checking?s=${ORDER_CODE}`],
    ])('is kept for %s', async (_name, answer, location) => {
      backend.reply(answer)

      expect((await land(`?s=${ORDER_CODE}`, english)).headers.get('location')).toBe(location)
    })

    it('is kept without a payment to ask about', async () => {
      expect((await land('', english)).headers.get('location')).toBe('/en/cart?paymentError=lookup')
    })

    it.each(['el', 'xx', '//evil.example'])('is the unprefixed page\'s for %s', async (value) => {
      backend.reply(ORDER_ANSWER)

      expect((await land(`?s=${ORDER_CODE}`, { cookie: `payment_language=${encodeURIComponent(value)}` })).headers.get('location'))
        .toBe(`/checkout/success/${ORDER_UUID}?s=${ORDER_CODE}`)
    })
  })

  it('refuses an oversized parameter before any lookup', async () => {
    const response = await land(`?t=${'x'.repeat(65)}`)

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
  })
})
