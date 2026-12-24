import { beforeEach, describe, expect, it } from 'vitest'
import handler from '~~/server/api/blog/comments/[id]/like.put'
import { backend, callRoute, jsonResponse, testSession, serveStore } from '~~/test/helpers/nitro'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'

const route = '/api/blog/comments/:id/like'

beforeEach(() => {
  serveStore(storeWithFeatures())
})

describe('PUT /api/blog/comments/:id/like', () => {
  it('forwards PUT to Django and returns the parsed like state', async () => {
    testSession.set({ user: { id: 9 }, secure: { accessToken: 'knox-1' } })
    backend.reply({ likesCount: 3, userHasLiked: true })

    const response = await callRoute(handler, { route, url: '/api/blog/comments/9/like', method: 'PUT' })

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ likesCount: 3, userHasLiked: true })
    expect(backend.lastRequest.method).toBe('PUT')
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/blog/comment/9/like')
    expect(backend.lastRequest.headers.get('authorization')).toBe('Bearer knox-1')
  })

  it('passes through an upstream 4xx body and status', async () => {
    testSession.set({ user: { id: 9 }, secure: { accessToken: 'knox-1' } })
    backend.reply(jsonResponse({ detail: 'Δεν βρέθηκε.' }, 404))

    const response = await callRoute(handler, { route, url: '/api/blog/comments/9/like', method: 'PUT' })

    expect(response.status).toBe(404)
    expect(response.body).toEqual({ detail: 'Δεν βρέθηκε.' })
  })

  it('rejects a non-numeric comment id without calling Django', async () => {
    testSession.set({ user: { id: 9 }, secure: { accessToken: 'knox-1' } })

    const response = await callRoute(handler, { route, url: '/api/blog/comments/abc/like', method: 'PUT' })

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
  })

  it('rejects an unauthenticated request without calling Django', async () => {
    const response = await callRoute(handler, { route, url: '/api/blog/comments/9/like', method: 'PUT' })

    expect(response.status).toBe(401)
    expect(backend.requests).toEqual([])
  })
})
