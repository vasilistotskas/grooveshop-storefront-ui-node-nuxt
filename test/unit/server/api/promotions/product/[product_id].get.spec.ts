import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import handler from '~~/server/api/promotions/product/[product_id].get'
import { backend, cacheOptionsOf, callRoute, createTestEvent, jsonResponse, serveStore } from '~~/test/helpers/nitro'
import { makeProductPromotion } from '~~/test/fixtures/promotion'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'

const route = '/api/promotions/product/:product_id'

beforeEach(() => {
  serveStore(storeWithFeatures())
})

describe('GET /api/promotions/product/[product_id]', () => {
  it('asks Django for one product\'s offers in the page language, on the request\'s store', async () => {
    backend.reply([])

    const response = await callRoute(handler, {
      route,
      url: '/api/promotions/product/2?languageCode=en',
      headers: { 'x-forwarded-host': 'evil.example' },
    })

    expect(response.status).toBe(200)
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/promotion/product/2')
    expect(backend.lastRequest.query).toEqual({ languageCode: 'en' })
    expect(backend.lastRequest.headers.get('x-forwarded-host')).toBe('shop.test')
  })

  it('rejects a non-numeric product id without calling the backend', async () => {
    const response = await callRoute(handler, { route, url: '/api/promotions/product/two' })

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
  })

  it('propagates Django\'s 404 for a missing product or switched-off promotions', async () => {
    backend.reply(jsonResponse({ detail: 'Not found.' }, 404))

    const response = await callRoute(handler, { route, url: '/api/promotions/product/2' })

    expect(response.status).toBe(404)
  })

  it('keys the cache by product and language', async () => {
    const { getKey } = cacheOptionsOf(handler)
    const keyFor = (productId: string, languageCode: string) => getKey!(createTestEvent({
      url: `/api/promotions/product/${productId}?languageCode=${languageCode}`,
      context: { params: { product_id: productId } },
    }))

    const base = await keyFor('2', 'el')

    expect(base).toContain('promotions:product:2:el')
    expect(await keyFor('3', 'el')).not.toBe(base)
    expect(await keyFor('2', 'en')).not.toBe(base)
    expect(await keyFor('2', 'el')).toBe(base)
  })

  // `endsAt` is the offer's own end; a promotion with no row can end first.
  describe('an answer with a row that stops holding', () => {
    const NOW = Date.parse('2026-12-27T10:00:00Z')
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'], now: NOW })
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    const answer = async (seconds: number | null) => {
      const validUntil = seconds === null ? null : new Date(NOW + seconds * 1000).toISOString()
      backend.reply([makeProductPromotion({ id: 1 }), makeProductPromotion({ id: 2, endsAt: null, validUntil })])
      const response = await callRoute(handler, { route, url: '/api/promotions/product/2' })
      expect(response.status).toBe(200)
      return response.headers.get('cache-control')
    }

    it('is not kept when one does before the entry is up', async () => {
      expect(await answer(299)).toBe('no-store')
    })

    it.each([[null], [600]])('is kept when none does: %s seconds', async (seconds) => {
      expect(await answer(seconds)).not.toBe('no-store')
    })

    it('is never served past its time', () => {
      expect(cacheOptionsOf(handler)).toMatchObject({ swr: false, maxAge: 300 })
      expect(cacheOptionsOf(handler).staleMaxAge).toBeUndefined()
    })
  })
})
