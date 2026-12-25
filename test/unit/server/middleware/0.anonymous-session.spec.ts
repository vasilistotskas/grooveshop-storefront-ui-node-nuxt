/**
 * A visitor without a session asks nuxt-auth-utils' session route on
 * every cached page; they get the empty session from here, and no
 * session is created for them. A visitor with one goes on to the module. The
 * app's `clear()` ends the session here, as every sign-out does.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import middleware from '~~/server/middleware/0.anonymous-session'
import { writeUserSession } from '~~/server/utils/userSession'
import { callHandler, createRequestEvent, createTestEvent, testSession } from '~~/test/helpers/nitro'

const run = (url: string, method = 'GET') => callHandler(middleware, createTestEvent({ url, method }))

describe('server/middleware/0.anonymous-session', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('answers a visitor without a session with the empty session, creating none', async () => {
    expect(await run('/api/_auth/session')).toEqual({})
    expect(testSession.minted).toBe(0)
  })

  it('leaves a visitor with a session to the module', async () => {
    testSession.set({ user: { id: 42 } })

    expect(await run('/api/_auth/session')).toBeUndefined()
  })

  it('ends the session for the app\'s clear(), so no answer on its way brings it back', async () => {
    const before = { user: { id: 42 }, secure: { sessionToken: 'st' } }
    testSession.set(before)

    expect(await run('/api/_auth/session', 'DELETE')).toEqual({ loggedOut: true })
    expect(testSession.data).toEqual({})

    testSession.set(before)
    expect(await writeUserSession(createRequestEvent(), session => ({ ...session, user: null }))).toBe(false)
  })

  it('answers clear() without a session too', async () => {
    expect(await run('/api/_auth/session', 'DELETE')).toEqual({ loggedOut: true })
    expect(testSession.minted).toBe(0)
  })

  it('notes when the request began', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-25T10:00:00Z') })
    const event = createTestEvent({ url: '/api/cart' })
    await callHandler(middleware, event)

    expect(event.context.beganAt).toBe(Date.parse('2026-12-25T10:00:00Z'))
  })

  it.each([
    ['GET', '/api/_auth/session/other'],
    ['GET', '/'],
  ])('lets %s %s through', async (method, url) => {
    expect(await run(url, method)).toBeUndefined()
  })
})
