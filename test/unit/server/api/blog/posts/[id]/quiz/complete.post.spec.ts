import { beforeEach, describe, expect, it } from 'vitest'
import handler from '~~/server/api/blog/posts/[id]/quiz/complete.post'
import { backend, callRoute, jsonResponse, testSession, serveStore } from '~~/test/helpers/nitro'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'

const route = '/api/blog/posts/:id/quiz/complete'
const url = '/api/blog/posts/3/quiz/complete'
const signIn = () => testSession.set({ user: { id: 9 }, secure: { accessToken: 'knox-1' } })

beforeEach(() => {
  serveStore(storeWithFeatures())
})

describe('POST /api/blog/posts/:id/quiz/complete', () => {
  it.each([
    { points: 10, reason: null },
    { points: 0, reason: 'daily_limit' },
  ])('tells Django who finished, and answers what it paid: $points, $reason', async (reward) => {
    signIn()
    backend.reply(reward)

    const response = await callRoute(handler, { route, url, method: 'POST' })

    expect(response.status).toBe(200)
    expect(response.body).toEqual(reward)
    expect(backend.lastRequest.method).toBe('POST')
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/blog/post/3/quiz/complete')
    expect(backend.lastRequest.headers.get('authorization')).toBe('Bearer knox-1')
  })

  it('passes on nothing a caller puts in the body: no answer reaches Django', async () => {
    signIn()
    backend.reply({ points: 10, reason: null })

    await callRoute(handler, { route, url, method: 'POST', body: { answers: { 1: 2 } } })

    expect(backend.lastRequest.body).toBeUndefined()
  })

  it('refuses a guest without calling Django', async () => {
    const response = await callRoute(handler, { route, url, method: 'POST' })

    expect(response.status).toBe(401)
    expect(backend.requests).toEqual([])
  })

  it.each(['blog', 'loyalty'] as const)('is a 404 on a store without %s, and Django is not asked', async (feature) => {
    signIn()
    const store = storeWithFeatures()
    serveStore({ ...store, features: { ...store.features, [feature]: false } })

    const response = await callRoute(handler, { route, url, method: 'POST' })

    expect(response.status).toBe(404)
    expect(backend.requests).toEqual([])
  })

  it('passes on Django\'s refusal', async () => {
    signIn()
    backend.reply(jsonResponse({ detail: 'Αυτό το άρθρο δεν έχει κουίζ.', code: 'quiz_not_found' }, 404))

    const response = await callRoute(handler, { route, url, method: 'POST' })

    expect(response.status).toBe(404)
    expect(response.body).toEqual({ detail: 'Αυτό το άρθρο δεν έχει κουίζ.', code: 'quiz_not_found' })
  })
})
