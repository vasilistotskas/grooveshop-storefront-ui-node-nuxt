import { beforeEach, describe, expect, it } from 'vitest'
import handler from '~~/server/api/subscriptions/newsletter.get'
import { backend, cacheOptionsOf, callRoute, createTestEvent, jsonResponse, serveStore } from '~~/test/helpers/nitro'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'

const route = '/api/subscriptions/newsletter'

beforeEach(() => {
  serveStore(storeWithFeatures())
})

describe('GET /api/subscriptions/newsletter', () => {
  it('reads availability from the store\'s backend', async () => {
    backend.reply({ available: true, name: 'Νέα' })

    const response = await callRoute(handler, { route, headers: { 'x-forwarded-host': 'evil.example' } })

    expect(response.body).toEqual({ available: true, name: 'Νέα' })
    expect(backend.lastRequest).toMatchObject({
      path: 'http://backend.test/api/v1/user/subscription/newsletter',
      method: 'GET',
    })
    // A form that names no newsletter asks about the store's default.
    expect(backend.lastRequest.query).toEqual({})
    // The answer is per tenant, so Django must see this store's host.
    expect(backend.lastRequest.headers.get('x-forwarded-host')).toBe('shop.test')
  })

  it('propagates the 404 Django answers while the newsletter is off', async () => {
    backend.reply(jsonResponse({ detail: 'Not found.' }, 404))

    const response = await callRoute(handler, { route })

    expect(response.status).toBe(404)
  })

  it('asks about the newsletter a band names', async () => {
    backend.reply({ available: true, name: 'Εβδομαδιαίο' })

    const response = await callRoute(handler, { route, url: `${route}?topic=7` })

    // The newsletter's name, which the band's consent sentence names.
    expect(response.body).toEqual({ available: true, name: 'Εβδομαδιαίο' })
    expect(backend.lastRequest.query).toEqual({ topic: '7' })
  })

  it('keys each newsletter\'s answer apart from the default\'s and from another\'s', async () => {
    const keyFor = (url: string) => cacheOptionsOf(handler).getKey!(createTestEvent({ url }))

    const store = await keyFor(route)
    const seven = await keyFor(`${route}?topic=7`)
    const eight = await keyFor(`${route}?topic=8`)

    expect(new Set([store, seven, eight]).size).toBe(3)
    expect(await keyFor(`${route}?topic=7`)).toBe(seven)
  })

  it('refuses a topic that is no number before reaching Django', async () => {
    const response = await callRoute(handler, { route, url: `${route}?topic=weekly` })

    expect(response.status).toBe(400)
    expect(backend.requests).toHaveLength(0)
  })
})
