import type { RequestEvent } from 'nuxt/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { processAllAuthSession } from '~~/server/utils/auth'
import { NOTE_LIMIT_MS } from '~~/server/utils/noteInTime'
import { endUserSession, requestBeganAt, sessionJudgedIn, whileSessionMayChange, writeUserSession } from '~~/server/utils/userSession'
import { makeSessionResponse } from '~~/test/fixtures/allauth'
import { makeUserDetails } from '~~/test/fixtures/user'
import { backend, createRequestEvent, log, testSession, useStorage } from '~~/test/helpers/nitro'

/**
 * The browser keeps the session of the answer that comes last. `testSession`
 * is the browser's cookie jar here: a request that began earlier brings what
 * the jar held then, so a late answer puts that back first (`bringing`).
 */
const ANNA = { user: { id: 7 }, secure: { sessionToken: 'anna', accessToken: 'knox-anna', generation: 'g-anna' } }
/** Signed in before sessions had generations: the session's id stands for one. */
const ANNA_BEFORE = { user: { id: 7 }, secure: { sessionToken: 'anna', accessToken: 'knox-anna' } }
const NOW = new Date('2026-12-25T10:00:00Z')

const sessionCookies = (event: RequestEvent) =>
  event.res.headers.getSetCookie().filter(cookie => cookie.startsWith('nuxt-auth-session='))

/** A request sent now, bringing the session the browser has. */
function sent(method = 'GET'): { event: RequestEvent, bringing: Record<string, unknown> } {
  const event = createRequestEvent({ method })
  requestBeganAt(event)
  return { event, bringing: structuredClone(testSession.data) }
}

/** What the browser is left with once `answer` of a request sent earlier is in. */
async function lateAnswer<T>({ event, bringing }: ReturnType<typeof sent>, answer: (event: RequestEvent) => Promise<T>) {
  const jar = structuredClone(testSession.data)
  testSession.set(bringing)
  const result = await answer(event)
  if (!sessionCookies(event).length) testSession.set(jar)
  return result
}

const signedInAs = (id: number, tokens: { session_token: string, access_token?: string }) => {
  const answer = makeSessionResponse({ user: { id } })
  return { ...answer, meta: { ...answer.meta, ...tokens } }
}
const signIn = async (token = 'fresh') => {
  backend.reply(makeUserDetails({ id: 8 }))
  await processAllAuthSession(sent('POST').event, signedInAs(8, { session_token: token, access_token: `knox-${token}` }))
}
const signOut = () => endUserSession(sent('DELETE').event, 'moved')
const keepUser = (event: RequestEvent) => writeUserSession(event, session => ({ ...session, user: { ...session.user!, username: 'late' } }))
const expire = (event: RequestEvent) => endUserSession(event, 'expired')
const pass = (ms: number) => vi.setSystemTime(Date.now() + ms)

/** Each test starts an hour after the last: an error written a minute ago is not written again. */
let startedAt = NOW.getTime()

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: startedAt += 3_600_000 })
})
afterEach(() => {
  vi.useRealTimers()
})

describe.each([['a generation', ANNA], ['only its id', ANNA_BEFORE]])('a session with %s', (_by, anna) => {
  beforeEach(() => testSession.set(anna))

  it('is written as long as nobody ended it, in the same generation', async () => {
    expect(await keepUser(sent().event)).toBe(true)

    expect(testSession.data).toEqual({ ...anna, user: { id: 7, username: 'late' } })
  })

  it.each([
    ['a write', keepUser],
    ['a clearing', expire],
  ])('%s that began before a sign-in changes nothing', async (_what, answer) => {
    const late = sent()
    pass(50)
    await signIn()
    const now = structuredClone(testSession.data)
    expect(now).toMatchObject({ user: { id: 8 }, secure: { sessionToken: 'fresh', generation: expect.any(String) } })
    pass(50)

    expect(await lateAnswer(late, answer)).toBe(false)

    expect(sessionCookies(late.event)).toEqual([])
    expect(testSession.data).toEqual(now)
  })

  it.each([
    ['a write', keepUser],
    ['a clearing', expire],
    ['a change of tokens', async (event: RequestEvent) => {
      await processAllAuthSession(event, { status: 200, meta: { access_token: 'rotated' } })
      return false
    }],
  ])('%s that began before a sign-out leaves the shopper out', async (_what, answer) => {
    const late = sent('POST')
    pass(50)
    await signOut()
    expect(testSession.data).toEqual({})
    pass(50)

    expect(await lateAnswer(late, answer)).toBe(false)

    expect(sessionCookies(late.event)).toEqual([])
    expect(testSession.data).toEqual({})
  })
})

describe('new tokens', () => {
  beforeEach(() => testSession.set(ANNA))

  it('of something the shopper did start a generation; the answers from before write nothing', async () => {
    const late = sent()
    await processAllAuthSession(sent('PATCH').event, { status: 200, meta: { access_token: 'knox-2' } })

    expect(testSession.data.secure).toEqual({ sessionToken: 'anna', accessToken: 'knox-2', generation: expect.any(String) })
    expect(testSession.data.secure.generation).not.toBe('g-anna')
    expect(await lateAnswer(late, keepUser)).toBe(false)
  })

  it('of a read, and tokens it already has, do not', async () => {
    await processAllAuthSession(sent('GET').event, { status: 200, meta: { session_token: 'rotated' } })
    await processAllAuthSession(sent('POST').event, { status: 200, meta: { session_token: 'rotated' } })

    expect(testSession.data.secure).toEqual({ sessionToken: 'rotated', accessToken: 'knox-anna', generation: 'g-anna' })
  })

  it('stored by a read are taken back when the shopper signs out before the account has come', async () => {
    const late = sent('GET')
    const signedOut = vi.fn(async () => {
      const jar = structuredClone(testSession.data)
      testSession.set(late.bringing)
      await signOut()
      testSession.set(jar)
      return makeUserDetails({ id: 7 })
    })
    backend.reply(signedOut)

    await processAllAuthSession(late.event, signedInAs(7, { session_token: 'rotated' }))

    expect(signedOut).toHaveBeenCalledOnce()
    expect(sessionCookies(late.event)).toEqual([])
  })
})

it('a write is taken back when the session ends while its cookie is being sealed', async () => {
  testSession.set(ANNA)
  const { event } = sent()

  const written = writeUserSession(event, (session) => {
    void useStorage('cache').setItem('session-ending:g-anna', { at: Date.now(), by: 'moved' })
    return session
  })

  expect(await written).toBe(false)
  expect(sessionCookies(event)).toEqual([])
})

describe('a session that expired', () => {
  beforeEach(() => testSession.set(ANNA))

  // A page's render clears it through an internal request, whose cookies the browser never gets.
  it('is cleared again by a request that began well after, for a browser that never heard', async () => {
    await expire(sent().event)
    testSession.set(ANNA)
    pass(9_999)
    expect(await expire(sent().event)).toBe(false)
    testSession.set(ANNA)
    pass(10_000)

    expect(await expire(sent().event)).toBe(true)
    expect(testSession.data).toEqual({})
  })

  it('is cleared at once by the page\'s own clear(), which asks nobody', async () => {
    await expire(sent().event)
    testSession.set(ANNA)

    expect(await endUserSession(sent('DELETE').event, 'moved', { atOnce: true })).toBe(true)
    expect(testSession.data).toEqual({})
  })

  // The sign-in that follows an expired session comes without it, so nothing on that session tells of it.
  it.each([
    ['before', false],
    ['after', true],
  ])('is not cleared by a slow sign-out sent just %s it was found so: the browser may hold a newer sign-in', async (_when, after) => {
    let late = sent('DELETE')
    pass(50)
    await expire(sent().event)
    if (after) {
      pass(50)
      testSession.set(ANNA)
      late = sent('DELETE')
    }
    testSession.set({})
    await signIn()
    const now = structuredClone(testSession.data)

    expect(await lateAnswer(late, event => endUserSession(event, 'moved'))).toBe(false)
    expect(sessionCookies(late.event)).toEqual([])
    expect(testSession.data).toEqual(now)
  })

  it('does not stand in the way of a sign-in that still brings it', async () => {
    await expire(sent().event)
    testSession.set(ANNA)

    await signIn()

    expect(testSession.data).toMatchObject({ user: { id: 8 }, secure: { sessionToken: 'fresh' } })
  })
})

// The connection dropped, or the page was loaded again: the browser still brings the ended session.
describe('a browser that never got the answer', () => {
  beforeEach(() => testSession.set(ANNA))

  it.each([
    ['sign-in', () => signIn('lost')],
    ['sign-out', signOut],
  ])('signs in at once after a lost %s', async (_what, lost) => {
    await lost()
    testSession.set(ANNA)
    pass(1)

    await signIn('again')

    expect(testSession.data).toMatchObject({ user: { id: 8 }, secure: { sessionToken: 'again' } })
  })

  it.each([
    ['a lost sign-out', signOut],
    // The page's render finds it expired and clears it, twice, where no cookie reaches the browser.
    ['a page given up while it loaded, its session expired', async () => {
      await expire(sent().event)
      testSession.set(ANNA)
      await endUserSession(sent('DELETE').event, 'moved', { atOnce: true })
    }],
  ])('is signed out at once by the page after %s', async (_what, lost) => {
    await lost()
    testSession.set(ANNA)
    pass(1)

    expect(await endUserSession(sent('DELETE').event, 'moved', { atOnce: true })).toBe(true)
    expect(testSession.data).toEqual({})
  })

  it('but the page\'s clear() from before a sign-in leaves that be', async () => {
    const late = sent('DELETE')
    pass(1)
    await signIn()
    const now = structuredClone(testSession.data)

    expect(await lateAnswer(late, event => endUserSession(event, 'moved', { atOnce: true }))).toBe(false)
    expect(testSession.data).toEqual(now)
  })
})

it('clears nothing for a visitor without a session, and gives them none', async () => {
  const { event } = sent('DELETE')

  expect(await endUserSession(event, 'moved')).toBe(true)
  expect(event.res.headers.getSetCookie()).toEqual([])
  expect(testSession.minted).toBe(0)
})

describe.each([
  ['is down', () => Promise.reject(new Error('redis is down'))],
  ['never answers', () => new Promise<never>(() => {})],
])('when the storage %s', (_how, answer) => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], now: startedAt })
    testSession.set(ANNA)
    vi.spyOn(useStorage(), 'getItem').mockImplementation(answer)
    vi.spyOn(useStorage(), 'setItem').mockImplementation(answer)
  })

  /** What `run` answers, once both notes it may ask for have had their time. */
  async function inTime<T>(run: Promise<T>): Promise<T | 'still waiting'> {
    let result: T | 'still waiting' = 'still waiting'
    void run.then(value => result = value)
    await vi.advanceTimersByTimeAsync(2 * NOTE_LIMIT_MS)
    return result
  }

  it('a sign-in still works', async () => {
    expect(await inTime(signIn())).toBeUndefined()
    expect(testSession.data).toMatchObject({ user: { id: 8 }, secure: { sessionToken: 'fresh' } })
  })

  it('a sign-out still works', async () => {
    expect(await inTime(signOut())).toBe(true)
    expect(testSession.data).toEqual({})
  })

  it('a change of the session is still made, and answers as it does', async () => {
    expect(await inTime(whileSessionMayChange(sent('POST').event, async () => 'changed'))).toBe('changed')
  })

  it('each note that fails is written as an error once a minute, not once a request', async () => {
    const ask = async () => {
      await inTime(sessionJudgedIn(sent().event))
      await inTime(whileSessionMayChange(sent('POST').event, async () => 'changed'))
      await inTime(signOut())
      testSession.set(ANNA)
    }
    const written = () => log.error.mock.calls.map(([line]) => (line as { action: string }).action).sort()
    const each = ['session:change-unread', 'session:change-unwritten', 'session:ending-unread', 'session:ending-unwritten']

    await ask()
    await ask()
    expect(written()).toEqual(each)

    await vi.advanceTimersByTimeAsync(60_000)
    await ask()
    expect(written()).toEqual([...each, ...each].sort())
  })

  it('a refused token is taken at its word: nothing says that it was replaced', async () => {
    expect(await inTime(sessionJudgedIn(sent().event))).toBeNull()
  })

  it('an answer that starts nothing leaves the session as it is: it may be a late one', async () => {
    const { event } = sent()

    expect(await inTime(keepUser(event))).toBe(false)
    expect(sessionCookies(event)).toEqual([])
  })
})

describe('a note that meets a reconnecting Redis', () => {
  beforeEach(() => testSession.set(ANNA))

  it('of a session\'s end is written once the client takes it, so a late answer still loses to it', async () => {
    const late = sent()
    vi.spyOn(useStorage(), 'setItem').mockRejectedValueOnce(new Error('Stream isn\'t writeable'))

    await signOut()

    testSession.set(ANNA)
    expect(await lateAnswer(late, keepUser)).toBe(false)
    expect(log.error).not.toHaveBeenCalled()
  })
})

describe('a note of a change of the session', () => {
  beforeEach(() => testSession.set(ANNA))

  // The change is made all the same. A lost first note is made up for at its end, and a lost second leaves the first.
  it.each([
    ['before it', 1, [false, true]],
    ['at its end', 2, [true, true]],
  ])('that is not written %s stops nothing', async (_when, failing, noted) => {
    const storage = useStorage()
    const write = storage.setItem.bind(storage)
    let writes = 0
    // Redis's own refusal, which is not asked again.
    vi.spyOn(storage, 'setItem').mockImplementation(async (...note) => {
      if (++writes === failing) throw Object.assign(new Error('OOM command not allowed'), { name: 'ReplyError' })
      return write(...note)
    })
    const seen: boolean[] = []
    const look = async () => seen.push(await sessionJudgedIn(sent().event) !== null)

    const answer = await whileSessionMayChange(sent('POST').event, async () => {
      await look()
      return 'changed'
    })
    await look()

    expect([answer, seen, writes]).toEqual(['changed', noted, 2])
    expect(log.error.mock.calls).toEqual([[expect.objectContaining({ action: 'session:change-unwritten' })]])
  })
})
