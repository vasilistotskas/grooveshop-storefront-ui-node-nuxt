import type { Driver } from 'unstorage'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import readAuthenticators from '~~/server/api/_allauth/app/v1/account/authenticators/index.get'
import verifyEmail from '~~/server/api/_allauth/app/v1/auth/email/verify.post'
import signOut from '~~/server/api/_allauth/app/v1/auth/session.delete'
import readSession from '~~/server/api/_allauth/app/v1/auth/session.get'
import readConfig from '~~/server/api/_allauth/app/v1/config.get'
import readCart from '~~/server/api/cart/index.get'
import addToCart from '~~/server/api/cart/items/index.post'
import { endUserSession } from '~~/server/utils/userSession'
import { makeAllAuthConfig, makeSessionResponse } from '~~/test/fixtures/allauth'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'
import { makeUserDetails } from '~~/test/fixtures/user'
import { backend, callRoute, createRequestEvent, jsonResponse, serveStore, testSession, useStorage } from '~~/test/helpers/nitro'
import type { BackendRequest } from '~~/test/helpers/nitro'

/**
 * Confirming a changed email address gives the shopper a new token, and Django
 * takes the old one no more before it has answered. A 401 for the old token
 * says "the sign-in has ended" to the browser, which would end the one that has
 * just begun: while the browser may still send the old token, the answer is 425.
 *
 * `testSession` is the browser's cookie: a request on its way brings the one the
 * browser had when it was sent, which `refusedCall` puts back.
 */
const ANNA = { user: { id: 7 }, secure: { sessionToken: 'anna', accessToken: 'knox-old', generation: 'g-anna' } }
const REFUSAL = { detail: 'Invalid token.' }

/** The cache as Redis keeps it: a note is gone once its `ttl` is over, which the harness's own storage ignores. */
function expiringDriver(): Driver {
  const notes = new Map<string, { value: string, until: number }>()
  const read = (key: string) => {
    const note = notes.get(key)
    return note && Date.now() < note.until ? note.value : null
  }
  return {
    hasItem: key => read(key) !== null,
    getItem: read,
    setItem: (key, value, { ttl }) => void notes.set(key, { value, until: Date.now() + ttl * 1000 }),
    removeItem: key => void notes.delete(key),
    getKeys: () => [...notes.keys()],
  }
}

const calls = {
  'a read': () => callRoute(readCart, { route: '/api/cart', context: { beganAt: Date.now() } }),
  'a change': () => callRoute(addToCart, { route: '/api/cart/items', method: 'POST', body: { product: 1, quantity: 1 }, context: { beganAt: Date.now() } }),
}

/** A call sent now, whose token Django refuses once `meanwhile` has happened. */
function refusedCall(call: () => ReturnType<typeof callRoute>, meanwhile?: () => Promise<unknown>) {
  const brought = structuredClone(testSession.data)
  backend.replyOnce(async () => {
    await meanwhile?.()
    testSession.set(brought)
    return jsonResponse(REFUSAL, 401)
  })
  return call()
}

/** The shopper types the code of the new address; `atDjango` happens between Django's change and its answer. */
async function confirmAddress(atDjango?: () => Promise<unknown>) {
  const answer = makeSessionResponse({ user: { id: 7 } })
  backend.replyOnce(async () => {
    await atDjango?.()
    backend.replyOnce(makeUserDetails({ id: 7 }))
    return { ...answer, meta: { ...answer.meta, access_token: 'knox-new' } }
  })
  const response = await callRoute(verifyEmail, { route: '/api/_allauth/app/v1/auth/email/verify', method: 'POST', body: { key: '123456' }, context: { beganAt: Date.now() } })
  expect(response.status).toBe(200)
  expect(testSession.data.secure).toMatchObject({ accessToken: 'knox-new' })
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-27T10:00:00Z') })
  useStorage().mount('cache', expiringDriver())
  serveStore(storeWithFeatures())
  testSession.set(ANNA)
})
afterEach(() => {
  vi.useRealTimers()
})

/** The shopper types a wrong code; `atDjango` happens before Django refuses it. */
async function wrongCode(atDjango?: () => Promise<unknown>) {
  backend.replyOnce(async () => {
    await atDjango?.()
    return jsonResponse({ status: 400, errors: [{ code: 'incorrect_code', param: 'key', message: 'Incorrect code.' }] }, 400)
  })
  const response = await callRoute(verifyEmail, { route: '/api/_allauth/app/v1/auth/email/verify', method: 'POST', body: { key: '000000' } })
  expect(response.status).toBe(400)
}

describe.each(Object.entries(calls))('%s whose token was replaced', (_what, call) => {
  it('while it was on its way is not told that the sign-in has ended', async () => {
    const response = await refusedCall(call, confirmAddress)

    expect(response.status).toBe(425)
  })

  it('is not told so either before Django has answered the change', async () => {
    let status: number | undefined
    await confirmAddress(async () => {
      status = (await refusedCall(call)).status
    })

    expect(status).toBe(425)
  })

  // Two tabs change the session at once. The end of one leaves the note the other needs.
  it.each([
    ['later', async () => () => wrongCode()],
    ['earlier', async () => {
      const [asked, refused] = [Promise.withResolvers<undefined>(), Promise.withResolvers<undefined>()]
      const earlier = wrongCode(async () => {
        asked.resolve(undefined)
        await refused.promise
      })
      await asked.promise
      return async () => {
        refused.resolve(undefined)
        await earlier
      }
    }],
  ])('nor when another change, begun %s, has ended first', async (_when, begin) => {
    const end = await begin()
    let status: number | undefined
    await confirmAddress(async () => {
      await end()
      vi.setSystemTime(Date.now() + 9_999)
      status = (await refusedCall(call)).status
    })

    expect(status).toBe(425)
  })

  it('is not told so while the new session is on its way to the browser, and is once it had the time to come', async () => {
    await confirmAddress()
    testSession.set(ANNA)

    vi.setSystemTime(Date.now() + 9_999)
    expect((await refusedCall(call)).status).toBe(425)

    vi.setSystemTime(Date.now() + 1)
    expect((await refusedCall(call)).status).toBe(401)
  })
})

// The browser never got the answer that ended its session, and goes on with the old one.
it.each<[string, () => Promise<unknown>]>([
  ['moved', confirmAddress],
  ['expired', () => endUserSession(createRequestEvent({ method: 'GET' }), 'expired')],
])('an earlier ending (%s) hides no change that is under way', async (_by, end) => {
  await end()
  testSession.set(ANNA)
  vi.setSystemTime(Date.now() + 11_000)

  let status: number | undefined
  await confirmAddress(async () => {
    status = (await refusedCall(calls['a read'])).status
  })

  expect(status).toBe(425)
})

// Asked again when it says, the server gives the new session's answer or says that the sign-in has ended.
describe('says when to ask again', () => {
  const waitOf = async (meanwhile?: () => Promise<unknown>) => (await refusedCall(calls['a read'], meanwhile)).headers.get('Retry-After')

  it('in a second, by when the new session has usually come', async () => {
    expect(await waitOf(confirmAddress)).toBe('1')
  })

  it('in a second as long as the change is under way, however long Django takes', async () => {
    const waits: (string | null)[] = []
    await confirmAddress(async () => {
      for (const ms of [0, 1_500, 20_000]) {
        vi.setSystemTime(Date.now() + ms)
        waits.push(await waitOf())
      }
    })

    expect(waits).toEqual(['1', '1', '1'])
  })

  it('counts its time from the end of the change', async () => {
    await wrongCode(async () => void vi.setSystemTime(Date.now() + 5_000))

    vi.setSystemTime(Date.now() + 1_000)
    expect(await waitOf()).toBe('9')
  })

  it.each([
    ['once the token was replaced', confirmAddress],
    ['once Django refused the change', wrongCode],
  ])('after that, when it can judge: %s', async (_when, change) => {
    await change()
    testSession.set(ANNA)
    expect(await waitOf()).toBe('1')

    vi.setSystemTime(Date.now() + 1_200)
    const wait = await waitOf()
    expect(wait).toBe('9')

    vi.setSystemTime(Date.now() + Number(wait) * 1_000)
    const response = await refusedCall(calls['a read'])
    expect([response.status, response.headers.get('Retry-After')]).toEqual([401, null])
  })
})

describe('a sign-in Django takes no more', () => {
  it('is said to have ended, in Django\'s words', async () => {
    const response = await refusedCall(calls['a read'])

    expect([response.status, response.body]).toEqual([401, REFUSAL])
  })

  it('is said so ten seconds after a change that Django refused, and until then is a read that failed', async () => {
    await wrongCode()

    vi.setSystemTime(Date.now() + 9_999)
    expect((await refusedCall(calls['a read'])).status).toBe(425)

    vi.setSystemTime(Date.now() + 1)
    const response = await refusedCall(calls['a read'])
    expect([response.status, response.body]).toEqual([401, REFUSAL])
  })
})

/**
 * After the platform's key was replaced, allauth gives the session a new name with
 * the first read of it, says that name once, and answers the old one with 410.
 */
describe('a session that a read finds renamed', () => {
  const ROUTES = {
    config: [readConfig, '/api/_allauth/app/v1/config'],
    session: [readSession, '/api/_allauth/app/v1/auth/session'],
    authenticators: [readAuthenticators, '/api/_allauth/app/v1/account/authenticators'],
  } as const
  type Read = keyof typeof ROUTES
  const ACCOUNT = '/user/account/7'

  /** The names allauth knows Anna's session by. */
  let live: Set<string>
  let renamed: number
  function allauth({ path, headers }: BackendRequest) {
    if (path.endsWith(ACCOUNT)) return makeUserDetails({ id: 7 })
    const name = headers.get('x-session-token')
    if (name && !live.has(name)) return jsonResponse({ status: 410, data: { flows: [] }, meta: { is_authenticated: false } }, 410)
    const meta = name === 'anna' ? { session_token: `anna-${++renamed}` } : {}
    if (name === 'anna') {
      live.delete(name)
      live.add(`anna-${renamed}`)
    }
    if (path.endsWith('/config')) return { ...makeAllAuthConfig(), meta }
    if (path.endsWith('/authenticators')) return { status: 200, data: [], meta }
    const session = makeSessionResponse({ user: { id: 7 } })
    return { ...session, meta: { ...session.meta, ...meta } }
  }
  beforeEach(() => {
    live = new Set(['anna'])
    renamed = 0
    backend.reply(allauth)
  })

  const accountsRead = () => backend.requests.filter(({ path }) => path.endsWith(ACCOUNT)).length
  const sessionCookies = (response: Awaited<ReturnType<typeof callRoute>>) =>
    response.headers.getSetCookie().filter(cookie => cookie.startsWith('nuxt-auth-session='))

  /** The answer to `read`, sent at `beganAt` with the session `brought`; the browser keeps the cookie of the answer, or what it had. */
  async function ask(read: Read, brought: Record<string, unknown> = testSession.data, beganAt = Date.now()) {
    const kept = structuredClone(testSession.data)
    testSession.set(brought)
    const [handler, route] = ROUTES[read]
    const response = await callRoute(handler, { route, context: { beganAt } })
    if (!sessionCookies(response).length) testSession.set(kept)
    return response
  }

  it.each(Object.keys(ROUTES) as Read[])('has its new name in the cookie of the answer (%s)', async (read) => {
    const response = await ask(read)

    expect(response.status).toBe(200)
    expect(sessionCookies(response)).toEqual([expect.stringMatching(/^nuxt-auth-session=sealed;/)])
    expect(testSession.data).toMatchObject({ user: { id: 7 }, secure: { sessionToken: 'anna-1', accessToken: 'knox-old' } })
  })

  it.each<[Read, Read]>([
    ['config', 'session'],
    ['config', 'authenticators'],
    ['session', 'authenticators'],
    ['authenticators', 'session'],
  ])('is not said to have ended to a read sent beside it with the old name (%s, then %s)', async (first, second) => {
    const beganAt = Date.now()
    await ask(first)
    vi.setSystemTime(Date.now() + 50)

    const refused = await ask(second, ANNA, beganAt)

    expect([refused.status, refused.headers.get('Retry-After'), sessionCookies(refused)]).toEqual([425, '1', []])
    vi.setSystemTime(Date.now() + 1_000)
    expect((await ask(second)).status).toBe(200)
    expect(testSession.data.secure).toMatchObject({ sessionToken: 'anna-1' })
  })

  it('is left alone by the config, which is read again without it', async () => {
    const beganAt = Date.now()
    await ask('session')

    const config = await ask('config', ANNA, beganAt)

    expect([config.status, sessionCookies(config)]).toEqual([200, []])
    expect(backend.lastRequest.headers.has('x-session-token')).toBe(false)
  })

  // Both were asked before allauth had dropped the old name: it renamed the session twice.
  it('keeps the first of two new names, and the second read loads no account', async () => {
    const beganAt = Date.now()
    await ask('session')
    live.add('anna')
    vi.setSystemTime(Date.now() + 50)

    const second = await ask('session', ANNA, beganAt)

    expect([second.status, sessionCookies(second)]).toEqual([200, []])
    expect([testSession.data.secure.sessionToken, renamed, accountsRead()]).toEqual(['anna-1', 2, 1])
  })

  it('ends no sign-in when Django refuses a token that was replaced with it', async () => {
    const response = await refusedCall(calls['a read'], () => ask('session'))

    expect([response.status, response.headers.get('Retry-After')]).toEqual([425, '1'])
  })

  it('is not ended by a read that is refused while its new name is being noted', async () => {
    const storage = useStorage()
    const look = storage.getItem.bind(storage)
    let looks = 0
    vi.spyOn(storage, 'getItem').mockImplementation(async (key: string) => {
      const note = await look(key)
      // The other server's note lands right after the first look at how the session ended.
      if (key.endsWith('session-ending:g-anna') && ++looks === 1) await storage.setItem(key, { at: Date.now(), by: 'rotated' }, { ttl: 600 })
      return note as never
    })
    live.clear()

    const response = await ask('session')

    expect([response.status, sessionCookies(response)]).toEqual([425, []])
  })

  it('is not ended by a read either while a change is under way', async () => {
    let refused: Awaited<ReturnType<typeof ask>> | undefined
    await confirmAddress(async () => {
      live.clear()
      backend.replyOnce(allauth)
      refused = await ask('session', ANNA)
      testSession.set(ANNA)
    })

    expect([refused!.status, sessionCookies(refused!)]).toEqual([425, []])
  })

  it('is signed out at once by a sign-out that still brings the old name', async () => {
    await ask('session')
    testSession.set(ANNA)

    const response = await callRoute(signOut, { route: '/api/_allauth/app/v1/auth/session', method: 'DELETE' })

    expect([response.status, testSession.data]).toEqual([410, {}])
    expect(sessionCookies(response)).toEqual([expect.stringMatching(/^nuxt-auth-session=;/)])
  })

  it.each<[string, () => Promise<unknown>]>([
    ['at once', async () => live.clear()],
    // The browser never got the new name.
    ['once the new name had the time to come', async () => {
      await ask('session')
      testSession.set(ANNA)
      vi.setSystemTime(Date.now() + 10_000)
    }],
  ])('and one that has really ended is said to have, %s', async (_when, end) => {
    await end()

    const response = await ask('session')

    expect([response.status, response.headers.get('Retry-After'), testSession.data]).toEqual([410, null, {}])
    expect(sessionCookies(response)).toEqual([expect.stringMatching(/^nuxt-auth-session=;/)])
  })

  it('keeps its new name when the cache can note nothing', async () => {
    vi.spyOn(useStorage(), 'setItem').mockRejectedValue(new Error('redis is down'))

    const response = await ask('session')

    expect(sessionCookies(response)).toEqual([expect.stringMatching(/^nuxt-auth-session=sealed;/)])
    expect(testSession.data.secure).toMatchObject({ sessionToken: 'anna-1' })
  })

  it('keeps its new name when the answer does not fit its schema', async () => {
    backend.replyOnce({ status: 200, data: 'drifted', meta: { session_token: 'anna-1' } })

    const response = await ask('authenticators')

    expect(response.status).toBe(422)
    expect(sessionCookies(response)).toEqual([expect.stringMatching(/^nuxt-auth-session=sealed;/)])
    expect(testSession.data.secure).toMatchObject({ sessionToken: 'anna-1' })
  })
})
