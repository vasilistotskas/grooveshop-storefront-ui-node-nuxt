/**
 * POST /api/meta-capi/view-content: a product view for Meta's Conversions API.
 * Django is asked only for a visitor who allowed advertising, on a store with a
 * pixel, with the browser's own event id; the shared secret goes to Django and
 * never back to the browser.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import cookieControl from '#cookie-control-options'
import { getAllCookieIdsString } from '~~/runtime/cookies/methods'
import handler from '~~/server/api/meta-capi/view-content.post'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { backend, callRoute, setRuntimeConfig } from '~~/test/helpers/nitro'

const route = '/api/meta-capi/view-content'
const TOKEN = 'shared-secret'
const EVENT_ID = 'b7c1f0a2d94e4f6b8a1c3e5d7f9a0b12'
const CONSENTED = `ncc_c=${getAllCookieIdsString(cookieControl)}; ncc_s=Meta; ncc_e=n~ad_storage`

const view = ({ cookie = CONSENTED, body = { productId: 12 } as unknown } = {}) => callRoute(handler, {
  route,
  url: route,
  method: 'POST',
  body,
  headers: {
    'cookie': `${cookie}; _fbp=fb.1.1.1; _fbc=fb.1.1.abc`,
    'user-agent': 'Visitor/1.0',
    'cf-connecting-ip': '203.0.113.7',
    'x-origin-verify': 'edge',
    'x-meta-event-id': EVENT_ID,
  },
  context: { tenant: validTenantConfig('shop.test', { metaPixelId: '123' }) },
})

describe('POST /api/meta-capi/view-content', () => {
  beforeEach(() => {
    setRuntimeConfig({ cachePurgeToken: TOKEN })
  })

  it('tells Django the view with the visitor\'s facts, the event id and the secret', async () => {
    backend.reply({ detail: 'Accepted.' })

    const response = await view()

    expect(response.status).toBe(200)
    expect(backend.requests).toHaveLength(1)
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/meta-capi/view-content')
    expect(backend.lastRequest.body).toEqual({ productId: 12 })
    expect(Object.fromEntries([
      'x-internal-token', 'x-consent-ads', 'x-meta-event-id', 'x-meta-fbp', 'x-meta-fbc',
      'x-real-ip', 'x-origin-verify', 'user-agent', 'x-forwarded-host',
    ].map(name => [name, backend.lastRequest.headers.get(name)]))).toEqual({
      'x-internal-token': TOKEN,
      'x-consent-ads': 'granted',
      'x-meta-event-id': EVENT_ID,
      'x-meta-fbp': 'fb.1.1.1',
      'x-meta-fbc': 'fb.1.1.abc',
      'x-real-ip': '203.0.113.7',
      'x-origin-verify': 'edge',
      'user-agent': 'Visitor/1.0',
      'x-forwarded-host': 'shop.test',
    })
    expect(JSON.stringify([response.body, [...response.headers]])).not.toContain(TOKEN)
  })

  it('asks Django nothing without ad consent', async () => {
    const response = await view({ cookie: `ncc_c=${getAllCookieIdsString(cookieControl)}; ncc_s=Meta; ncc_e=n` })

    expect(response.status).toBe(204)
    expect(backend.requests).toEqual([])
  })

  it('refuses a body that names no product, without calling Django', async () => {
    const response = await view({ body: { productId: 'twelve' } })

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
  })
})
