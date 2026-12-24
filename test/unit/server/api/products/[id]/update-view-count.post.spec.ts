import { beforeEach, describe, expect, it } from 'vitest'
import handler from '~~/server/api/products/[id]/update-view-count.post'
import { backend, callRoute, jsonResponse, serveStore } from '~~/test/helpers/nitro'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'

/**
 * POST /api/products/[id]/update-view-count: answers 204 with no body,
 * which nobody reads.
 *
 * Django throttles view counting per visitor (`ViewCountThrottle`). A bare
 * `$fetch` reaches it as this pod — no visitor User-Agent or IP — which
 * puts every anonymous visitor in one bucket and silently stops the
 * counter once it fills. `useBackendFetch()` relays the visitor's
 * identity, so the request Django sees must carry it.
 */

const route = '/api/products/:id/update-view-count'

/** Django's answer once it stops sending the product (django #1004). */
const counted = () => jsonResponse(undefined, 204)
const VISITOR = { 'user-agent': 'Mozilla/5.0 (iPhone) Safari/604.1', 'cf-connecting-ip': '203.0.113.9' }

const view = (id = '42') => callRoute(handler, {
  route,
  url: `/api/products/${id}/update-view-count`,
  method: 'POST',
  headers: VISITOR,
})

beforeEach(() => {
  serveStore(storeWithFeatures())
})

describe('POST /api/products/[id]/update-view-count', () => {
  it('counts the view at Django as the visitor, not as this pod, and answers 204', async () => {
    backend.reply(counted())

    const response = await view()

    expect(response.status).toBe(204)
    expect(response.body).toBeUndefined()
    const sent = backend.lastRequest
    expect(sent.method).toBe('POST')
    expect(sent.path).toBe('http://backend.test/api/v1/product/42/update_view_count')
    expect(sent.headers.get('user-agent')).toBe(VISITOR['user-agent'])
    expect(sent.headers.get('x-real-ip')).toBe(VISITOR['cf-connecting-ip'])
  })

  it('answers 204 with no body while Django still sends the product, without reading it', async () => {
    // Today's Django answers with the product; the route must not validate
    // a body nobody reads (a product short of the schema fails nothing).
    backend.reply({ id: 42, viewCount: 7 })

    const response = await view()

    expect(response.status).toBe(204)
    expect(response.body).toBeUndefined()
  })

  it('relays Django\'s 429 when the visitor counted too often', async () => {
    backend.reply(jsonResponse({ detail: 'Request was throttled.' }, 429))

    const response = await view()

    expect(response.status).toBe(429)
    expect(response.body).toEqual({ detail: 'Request was throttled.' })
  })

  it('rejects a non-numeric product id without calling Django', async () => {
    const response = await view('abc')

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
  })
})
