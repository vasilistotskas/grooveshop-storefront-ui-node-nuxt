import { beforeEach, describe, expect, it } from 'vitest'
import list from '~~/server/api/notification/push/devices/index.post'
import remove from '~~/server/api/notification/push/devices/[id]/index.delete'
import subscribe from '~~/server/api/notification/push/subscribe.post'
import unsubscribe from '~~/server/api/notification/push/unsubscribe.post'
import { backend, callRoute, jsonResponse, serveStore, testSession } from '~~/test/helpers/nitro'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'

const ENDPOINT = 'https://push.example/send/abc'
const KEYS = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }
const DEVICE = {
  id: 7,
  family: 'Chrome',
  language: 'el',
  created: '2026-01-02T10:00:00+02:00',
  lastDelivered: null,
  current: true,
}

beforeEach(() => {
  serveStore(storeWithFeatures())
  testSession.set({ user: { id: 9 }, secure: { accessToken: 'knox-1' } })
})

describe('POST /api/notification/push/subscribe', () => {
  const call = (body: unknown) => callRoute(subscribe, { url: '/api/notification/push/subscribe', method: 'POST', body })

  it('forwards the subscription as the signed-in customer and answers 204', async () => {
    backend.reply(new Response(null, { status: 204 }))

    const response = await call({ endpoint: ENDPOINT, keys: KEYS, language: 'el' })

    expect(response.status).toBe(204)
    expect(backend.lastRequest.method).toBe('POST')
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/notification/push/subscribe')
    expect(backend.lastRequest.body).toEqual({ endpoint: ENDPOINT, keys: KEYS, language: 'el' })
    expect(backend.lastRequest.headers.get('authorization')).toBe('Bearer knox-1')
  })

  it('refuses a subscription without its keys, without calling Django', async () => {
    const response = await call({ endpoint: ENDPOINT, language: 'el' })

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
  })

  it('passes Django\'s refusal through', async () => {
    backend.reply(jsonResponse({ endpoint: ['Not a push service.'] }, 400))

    const response = await call({ endpoint: ENDPOINT, keys: KEYS, language: 'el' })

    expect(response.status).toBe(400)
    expect(response.body).toEqual({ endpoint: ['Not a push service.'] })
  })

  it('refuses a guest without calling Django', async () => {
    testSession.set({})

    const response = await call({ endpoint: ENDPOINT, keys: KEYS, language: 'el' })

    expect(response.status).toBe(401)
    expect(backend.requests).toEqual([])
  })
})

describe('POST /api/notification/push/unsubscribe', () => {
  const call = () => callRoute(unsubscribe, { url: '/api/notification/push/unsubscribe', method: 'POST', body: { endpoint: ENDPOINT } })

  it('forwards the address even while the store has notices off', async () => {
    serveStore(storeWithFeatures(['webPush']))
    backend.reply(new Response(null, { status: 204 }))

    const response = await call()

    expect(response.status).toBe(204)
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/notification/push/unsubscribe')
    expect(backend.lastRequest.body).toEqual({ endpoint: ENDPOINT })
    expect(backend.lastRequest.headers.get('authorization')).toBe('Bearer knox-1')
  })
})

describe('POST /api/notification/push/devices', () => {
  const call = () => callRoute(list, { url: '/api/notification/push/devices', method: 'POST', body: { endpoint: ENDPOINT } })

  it('answers the customer\'s devices', async () => {
    backend.reply([DEVICE])

    const response = await call()

    expect(response.status).toBe(200)
    expect(response.body).toEqual([DEVICE])
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/notification/push/devices')
    expect(backend.lastRequest.body).toEqual({ endpoint: ENDPOINT })
  })

  it('refuses an answer that is not a list of devices', async () => {
    backend.reply([{ id: 7 }])

    const response = await call()

    expect(response.status).toBe(422)
  })
})

describe('DELETE /api/notification/push/devices/:id', () => {
  const route = '/api/notification/push/devices/:id'

  it('deletes that device and answers 204', async () => {
    backend.reply(new Response(null, { status: 204 }))

    const response = await callRoute(remove, { route, url: '/api/notification/push/devices/7', method: 'DELETE' })

    expect(response.status).toBe(204)
    expect(backend.lastRequest.method).toBe('DELETE')
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/notification/push/devices/7')
    expect(backend.lastRequest.headers.get('authorization')).toBe('Bearer knox-1')
  })

  it('refuses an id that is not a number, without calling Django', async () => {
    const response = await callRoute(remove, { route, url: '/api/notification/push/devices/abc', method: 'DELETE' })

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
  })
})
