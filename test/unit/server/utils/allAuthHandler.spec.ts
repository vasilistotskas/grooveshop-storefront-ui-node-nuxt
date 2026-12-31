import { describe, expect, it } from 'vitest'
import login from '~~/server/api/_allauth/app/v1/auth/login.post'
import session from '~~/server/api/_allauth/app/v1/auth/session.get'
import sessions from '~~/server/api/_allauth/app/v1/auth/sessions/index.get'
import { withoutAllAuthTokens } from '~~/server/utils/allAuthHandler'
import { backend, callRoute, jsonResponse, testSession } from '~~/test/helpers/nitro'
import { makeAllAuthSession, makePendingFlowResponse, makeSessionResponse } from '~~/test/fixtures/allauth'
import { makeUserDetails } from '~~/test/fixtures/user'

/**
 * Django's tokens stay on the server: kept in the sealed session, and absent
 * from every answer the browser gets, whichever way the route answered.
 */
const TOKENS = { session_token: 'sess-new', access_token: 'knox-new' }

const withTokens = <T extends { meta?: object }>(body: T) => ({ ...body, meta: { ...body.meta, ...TOKENS } })

describe('withoutAllAuthTokens', () => {
  it('drops both tokens and keeps the rest of the answer', () => {
    const answer = { status: 200, data: { a: 1 }, meta: { is_authenticated: true, ...TOKENS } }

    expect(withoutAllAuthTokens(answer)).toEqual({ status: 200, data: { a: 1 }, meta: { is_authenticated: true } })
    expect(answer.meta).toEqual({ is_authenticated: true, ...TOKENS })
  })

  it('drops them from the meta of anything the answer wraps', () => {
    const wrapped = { session: { status: 200, meta: { is_authenticated: true, ...TOKENS } }, list: [{ meta: TOKENS }] }

    expect(withoutAllAuthTokens(wrapped)).toEqual({ session: { status: 200, meta: { is_authenticated: true } }, list: [{ meta: {} }] })
  })

  it.each([undefined, null, 'text', { status: 200 }, { meta: null }])('leaves %j as it is', (body) => {
    expect(withoutAllAuthTokens(body)).toEqual(body)
  })
})

describe('a route that asks allauth', () => {
  it('keeps the tokens of a sign-in and answers without them', async () => {
    const answer = withTokens(makeSessionResponse({ user: { id: 5 } }))
    backend.reply(request => request.path.includes('/_allauth/') ? answer : makeUserDetails({ id: 5 }))

    const response = await callRoute(login, {
      route: '/api/_allauth/app/v1/auth/login',
      method: 'POST',
      body: { email: 'maria@example.com', password: 'correct-horse-battery' },
    })

    expect(response.status).toBe(200)
    expect(response.body).toHaveProperty('meta', { is_authenticated: true })
    expect(testSession.data.secure).toEqual({ sessionToken: 'sess-new', accessToken: 'knox-new', generation: expect.any(String) })
  })

  it('keeps the tokens of a pending step and forwards its 401 without them', async () => {
    backend.reply(jsonResponse(withTokens(makePendingFlowResponse('mfa_authenticate')), 401))

    const response = await callRoute(login, {
      route: '/api/_allauth/app/v1/auth/login',
      method: 'POST',
      body: { email: 'maria@example.com', password: 'correct-horse-battery' },
    })

    expect(response.status).toBe(401)
    expect(response.body).toHaveProperty('data.meta', { is_authenticated: false })
    expect(testSession.data.secure).toEqual({ sessionToken: 'sess-new', accessToken: 'knox-new', generation: expect.any(String) })
  })

  it('keeps the tokens of a thrown 401 and answers without them', async () => {
    testSession.set({ secure: { sessionToken: 'sess-old' }, user: { id: 5 } })
    backend.reply(jsonResponse(withTokens(makePendingFlowResponse('mfa_authenticate')), 401))

    const response = await callRoute(session, { route: '/api/_allauth/app/v1/auth/session' })

    expect(response.status).toBe(401)
    expect(response.body).toHaveProperty('data.meta', { is_authenticated: false })
    expect(JSON.stringify(response.body)).not.toMatch(/sess-new|knox-new/)
    expect(testSession.data.secure).toEqual({ sessionToken: 'sess-new', accessToken: 'knox-new', generation: expect.any(String) })
  })

  it('keeps a replacement on a refused form and forwards the error without it', async () => {
    const errors = [{ code: 'invalid_login', message: 'Refused' }]
    backend.reply(jsonResponse({ status: 400, errors, meta: { session_token: 'new' } }, 400))
    const response = await callRoute(login, {
      route: '/api/_allauth/app/v1/auth/login',
      method: 'POST',
      body: { email: 'maria@example.com', password: 'correct-horse-battery' },
    })

    expect(response.status).toBe(400)
    expect(response.body).toHaveProperty('data', { status: 400, errors, meta: {} })
    expect(testSession.data.secure.sessionToken).toBe('new')
  })

  it('creates nothing without tokens and keeps a replacement on the next tokenless read without writing again', async () => {
    backend.reply({ status: 200, data: [makeAllAuthSession()] })
    const response = await callRoute(sessions, { route: '/api/_allauth/app/v1/auth/sessions' })

    expect(response.status).toBe(200)
    expect(response.headers.getSetCookie()).toEqual([])
    expect(testSession.data).toEqual({})

    backend.reply({ status: 200, data: [makeAllAuthSession()], meta: { session_token: 'replacement' } })
    await callRoute(sessions, { route: '/api/_allauth/app/v1/auth/sessions' })
    expect(testSession.data.secure.sessionToken).toBe('replacement')

    backend.reply({ status: 200, data: [makeAllAuthSession()] })
    const last = await callRoute(sessions, { route: '/api/_allauth/app/v1/auth/sessions' })
    expect(backend.lastRequest.headers.get('x-session-token')).toBe('replacement')
    expect(last.headers.getSetCookie()).toEqual([])
  })

  it('answers a read that signs nobody in without them', async () => {
    testSession.set({ secure: { sessionToken: 'sess-old' }, user: { id: 5 } })
    backend.reply(jsonResponse({ status: 200, data: [makeAllAuthSession()], meta: TOKENS }))

    const response = await callRoute(sessions, { route: '/api/_allauth/app/v1/auth/sessions' })

    expect(response.status).toBe(200)
    expect(JSON.stringify(response.body)).not.toMatch(/sess-new|knox-new/)
  })
})
