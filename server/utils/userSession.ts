import { randomUUID } from 'node:crypto'
import { useStorage } from 'nitropack/runtime'
import { useRuntimeConfig } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import type { SecureSessionData, UserSession } from '#auth-utils'

/**
 * Every write of the shopper's session (nuxt-auth-utils' `nuxt-auth-session`).
 *
 * The session is one sealed cookie: a write sends the whole of it back as the
 * request read it when it began, and the browser keeps the write whose answer
 * comes last. So the answer to a request that began before a sign-in, a
 * sign-out or a change of account put the shopper of before back in, or the
 * one of now out (#874).
 *
 * Hence generations. A session belongs to one, `secure.generation`, or its own
 * id until its first sign-in. Whatever changes who is signed in, or the tokens
 * they go by, ends the generation and starts another; that it ended is noted
 * where every server sees it, before the answer leaves. An answer about a
 * generation that has ended writes nothing.
 *
 * The browser may never get the answer that ended it: the connection dropped, or
 * the page was loaded again before it was drawn (the session its render was given
 * travels with the page, `keepRenderSession` in `app/utils/api.ts`). It then still
 * brings the ended session. So what a shopper does next (a sign-in, new tokens,
 * the page's own `clear()`) goes through at once: only a request that began
 * before the end loses to it. A
 * clearing that waits for Django first has to have begun well after
 * (`ANSWER_ARRIVES_MS`), as its answer can come after a sign-in that no longer
 * brought the ended session, and so left no note on it.
 *
 * What is not the shopper's identity stays out of the session: the cart has a
 * cookie of its own (`cartSession.ts`), a post's readers a note in the storage
 * (`update-view-count.post.ts`).
 *
 * The notes are as shared as the `cache` mount is: kept per build, so of two
 * serving side by side during a deploy one does not see the other's, and in a
 * pod's own memory until it has reached Redis (`server/plugins/storage.ts`). No
 * request waits long for one (`noteInTime`).
 */
type Session = Omit<Partial<UserSession>, 'id'> & { secure?: SecureSessionData }

interface Ending {
  /** When, in epoch milliseconds. */
  at: number
  /** `moved`: a sign-in, a sign-out, new tokens. `rotated`: a read got replacement tokens. `expired`: allauth no longer knows the session. */
  by: 'moved' | 'expired' | 'rotated'
}

/** Longer than any request lives. */
const ENDING_KEPT_S = 10 * 60
/** A request that began this long after a session ended had the time to be sent without it. */
const ANSWER_ARRIVES_MS = 10_000
/** By when it usually has: what is asked again then mostly brings the new session. */
const ANSWER_USUALLY_ARRIVES_MS = 1_000

/** A change that may end the session: when it began, or when it was `over`. */
interface Change {
  at: number
  over: boolean
}

const endingKey = (generation: string) => `session-ending:${generation}`
const changeKey = (generation: string) => `session-change:${generation}`

/** When the request began: `server/middleware/0.anonymous-session.ts` asks first. */
export const requestBeganAt = (event: RequestEvent): number => (event.context.beganAt ??= Date.now())

const beganBefore = (event: RequestEvent, ending: Ending) => requestBeganAt(event) <= ending.at
const beganBeforeTold = (event: RequestEvent, ending: Ending) => requestBeganAt(event) < ending.at + ANSWER_ARRIVES_MS

async function sessionOf(event: RequestEvent): Promise<{ session: Session, generation: string }> {
  const { id, ...session } = await getUserSession(event)
  return { session, generation: session.secure?.generation ?? id }
}

/** `shared`: the browser had it before this request, so another may have ended it. */
async function sessionToWrite(event: RequestEvent) {
  const had = requestHasSession(event)
  const { session, generation } = await sessionOf(event)
  return { session, generation, shared: had && event.context.startedGeneration !== generation }
}

/** How the generation ended, `null` while it goes on, `undefined` when the storage cannot say. */
async function endingOf(generation: string): Promise<Ending | null | undefined> {
  try {
    return await noteInTime(useStorage('cache').getItem<Ending>(endingKey(generation)))
  }
  catch (error) {
    log.error({ action: 'session:ending-unread', error })
    return undefined
  }
}

async function noteEnding(generation: string, by: Ending['by']): Promise<void> {
  try {
    await noteInTime(useStorage('cache').setItem<Ending>(endingKey(generation), { at: Date.now(), by }, { ttl: ENDING_KEPT_S }))
  }
  catch (error) {
    // The sign-in or sign-out itself goes on: only its late answers are not told.
    log.error({ action: 'session:ending-unwritten', error })
  }
}

/**
 * Runs `change`, a request that may give the shopper new tokens or end their
 * session, and notes that it is under way. Django takes the old token no more
 * before it has answered (a confirmed address deletes it and then goes on), so
 * another request can be refused for it before there is an ending to note.
 *
 * The note stands as long as a change may wait for Django. Its end writes it
 * again, for as long as an answer may still be on its way, and never takes it
 * back: two tabs may change the session at once, and the end of one leaves the
 * other's note standing that long. One that Django has not answered by then is
 * not noted any more; that is accepted, as telling the changes apart would mean
 * listing the cache's keys, which no request does. After a change that Django
 * refused, a sign-in that has really ended is told so that much later
 * (`sessionJudgedIn`).
 */
export async function whileSessionMayChange<T>(event: RequestEvent, change: () => Promise<T>): Promise<T> {
  if (!(await readUserSession(event)).secure?.accessToken) return change()
  const { generation } = await sessionOf(event)
  await noteChange(generation, { over: false, keptMs: WRITE_LIMIT_MS })
  try {
    return await change()
  }
  finally {
    await noteChange(generation, { over: true, keptMs: ANSWER_ARRIVES_MS })
  }
}

async function noteChange(generation: string, { over, keptMs }: { over: boolean, keptMs: number }): Promise<void> {
  try {
    await noteInTime(useStorage('cache').setItem<Change>(changeKey(generation), { at: Date.now(), over }, { ttl: keptMs / 1000 }))
  }
  catch (error) {
    // The change itself goes on: only what a call refused meanwhile is told may be wrong.
    log.error({ action: 'session:change-unwritten', error })
  }
}

/** The change that is under way, or ended so lately that a refusal of the token may be of its time. */
async function changeOf(generation: string): Promise<Change | null> {
  try {
    return await noteInTime(useStorage('cache').getItem<Change>(changeKey(generation)))
  }
  catch (error) {
    log.error({ action: 'session:change-unread', error })
    return null
  }
}

/**
 * Leaves the browser's session as it is: also takes back what this answer
 * already carries, like the tokens stored before the account was asked for.
 */
function refuse(event: RequestEvent): false {
  log.info('auth', 'The session ended while this request was out: left as it is')
  const { headers } = event.res
  const others = headers.getSetCookie().filter(cookie => !cookie.startsWith(`${useRuntimeConfig().session.name}=`))
  headers.delete('set-cookie')
  for (const cookie of others) headers.append('set-cookie', cookie)
  return false
}

/**
 * Whether what the shopper did (a sign-in, a sign-out, new tokens for a change)
 * has ended the request's session since it began. Not a new name that a read was
 * given: that is the same shopper, whose cart it still is.
 */
export async function sessionMovedMeanwhile(event: RequestEvent): Promise<boolean> {
  if (!requestHasSession(event)) return false
  const ending = await endingOf((await sessionOf(event)).generation)
  return ending?.by === 'moved' && beganBefore(event, ending)
}

/**
 * In how many milliseconds Django's refusal of the request's tokens can be judged,
 * `null` when it can be now: the sign-in has ended. It cannot be while they are
 * being replaced, or were so lately that the browser may not have the new ones
 * yet: the refusal then says nothing of the sign-in the shopper has now
 * (`handleError`, `endRefusedSession`). An ending from before does not hide a
 * change under way: a browser that never got its answer goes on with that session.
 *
 * A moment while a change is under way, whose answer brings the new session, and
 * right after it; asked later than that, what is left of the time the answer may
 * take from the end of the change.
 */
export async function sessionJudgedIn(event: RequestEvent): Promise<number | null> {
  if (!requestHasSession(event)) return null
  const { generation } = await sessionOf(event)
  const change = await changeOf(generation)
  if (change && !change.over) return ANSWER_USUALLY_ARRIVES_MS
  const ending = await endingOf(generation)
  const ends = [
    ...(change ? [change.at] : []),
    ...(ending && ending.by !== 'expired' && beganBeforeTold(event, ending) ? [ending.at] : []),
  ]
  if (!ends.length) return null
  const passed = Date.now() - Math.max(...ends)
  return passed < ANSWER_USUALLY_ARRIVES_MS
    ? ANSWER_USUALLY_ARRIVES_MS
    : Math.max(ANSWER_ARRIVES_MS - passed, ANSWER_USUALLY_ARRIVES_MS)
}

/**
 * Writes the session, as `change` makes it of the one the request has.
 *
 * `starts`: the shopper did something that changes who is signed in, the tokens
 * they go by or a sign-in under way, so a new generation starts with it.
 *
 * Returns whether it was written: not after another request has ended the
 * session, nor, for a write that starts nothing, when that cannot be known.
 */
export async function writeUserSession(
  event: RequestEvent,
  change: (session: Session) => Session,
  { starts = false }: { starts?: boolean } = {},
): Promise<boolean> {
  const { session, generation, shared } = await sessionToWrite(event)
  if (starts) {
    const next = change(session)
    const rotates = event.req.method === 'GET' && (next.secure?.sessionToken !== session.secure?.sessionToken
      || next.secure?.accessToken !== session.secure?.accessToken)
    const ending = shared ? await endingOf(generation) : null
    if (ending && (ending.by === 'moved' || rotates) && beganBefore(event, ending)) return refuse(event)
    if (shared) {
      // A read can move the tokens too. A sign-out still wins while the
      // read waits for the account, even though it brings the old cookie.
      if (rotates) event.context.rotatedFrom = generation
      await noteEnding(generation, rotates ? 'rotated' : 'moved')
    }
    const started = event.context.startedGeneration = randomUUID()
    await replaceUserSession(event, { ...next, secure: { ...next.secure, generation: started } })
    return true
  }
  const next = change(session)
  const kept = session.secure?.generation
  await replaceUserSession(event, kept ? { ...next, secure: { ...next.secure, generation: kept } } : next)
  // Asked last, once the cookie is sealed: the later, the fewer endings it misses.
  // A sign-out says so in the note of the session this read replaced. No note to read is no
  // word of one, and this cookie is the only copy of the name Django gives once.
  const replaced = event.context.rotatedFrom && await endingOf(event.context.rotatedFrom)
  if (replaced && replaced.by !== 'rotated') return refuse(event)
  return shared && await endingOf(generation) !== null ? refuse(event) : true
}

/**
 * Ends the session and clears its cookie: `moved` when the shopper leaves,
 * `expired` when allauth no longer knows the session.
 *
 * Returns whether the browser is left without this session: not when another
 * request has just ended it, and the browser may hold a newer one: a sign-in
 * made once an expired session was cleared leaves no trace on that session.
 *
 * `atOnce`: the request asks nobody before it answers, so its answer is not a
 * late one. It loses only to a sign-in or sign-out made since it began.
 */
export async function endUserSession(event: RequestEvent, by: 'moved' | 'expired', { atOnce = false } = {}): Promise<boolean> {
  if (!requestHasSession(event)) return true
  const { generation } = await sessionOf(event)
  const ending = await endingOf(generation)
  if (ending && !(ending.by === 'rotated' && by === 'moved')) {
    const refused = atOnce ? ending.by === 'moved' && beganBefore(event, ending) : beganBeforeTold(event, ending)
    if (refused) return refuse(event)
  }
  await noteEnding(generation, by)
  await clearUserSession(event)
  return true
}

/**
 * A read was told that allauth knows its session no more (410): ends the session,
 * at once, unless its name was only just replaced. Another read then has the new
 * one, and the browser has it or is about to get it.
 *
 * Returns `null` when the sign-in has ended, else in how many milliseconds that
 * can be judged (`sessionJudgedIn`). Asked again when the session was not ended:
 * another request may have noted the new name in between.
 */
export async function endRefusedSession(event: RequestEvent): Promise<number | null> {
  const judgedIn = await sessionJudgedIn(event)
  if (judgedIn !== null || await endUserSession(event, 'expired')) return judgedIn
  return sessionJudgedIn(event)
}
