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
 * The browser may never get the answer that ended it: the connection dropped,
 * or a page's render asked for the session, whose internal request's cookies go
 * nowhere. So what a shopper does on purpose, and the clearing of a session
 * allauth no longer knows, go through again once the request began well after
 * the end (`ANSWER_ARRIVES_MS`): that browser was not told.
 *
 * What is not the shopper's identity stays out of the session: the cart has a
 * cookie of its own (`cartSession.ts`), a post's readers a note in the storage
 * (`update-view-count.post.ts`).
 *
 * The notes are kept per build, as the whole `cache` mount is: while two builds
 * serve side by side, for the minutes of a deploy, one does not see the other's.
 */
type Session = Omit<Partial<UserSession>, 'id'> & { secure?: SecureSessionData }

interface Ending {
  /** When, in epoch milliseconds. */
  at: number
  /** `moved`: a sign-in, a sign-out, new tokens. `expired`: allauth no longer knows the session. */
  by: 'moved' | 'expired'
}

/** Longer than any request lives. */
const ENDING_KEPT_S = 10 * 60
/** A request that began this long after a session ended had the time to be sent without it. */
const ANSWER_ARRIVES_MS = 10_000

const endingKey = (generation: string) => `session-ending:${generation}`

/** When the request began: `server/middleware/0.anonymous-session.ts` asks first. */
export const requestBeganAt = (event: RequestEvent): number => (event.context.beganAt ??= Date.now())

const beganBeforeTold = (event: RequestEvent, ending: Ending) => requestBeganAt(event) < ending.at + ANSWER_ARRIVES_MS

async function sessionOf(event: RequestEvent): Promise<{ session: Session, generation: string }> {
  const { id, ...session } = await getUserSession(event)
  return { session, generation: session.secure?.generation ?? id }
}

/** How the generation ended, `null` while it goes on, `undefined` when the storage cannot say. */
async function endingOf(generation: string): Promise<Ending | null | undefined> {
  try {
    return await useStorage('cache').getItem<Ending>(endingKey(generation))
  }
  catch (error) {
    log.error({ action: 'session:ending-unread', error })
    return undefined
  }
}

async function noteEnding(generation: string, by: Ending['by']): Promise<void> {
  try {
    await useStorage('cache').setItem<Ending>(endingKey(generation), { at: Date.now(), by }, { ttl: ENDING_KEPT_S })
  }
  catch (error) {
    // The sign-in or sign-out itself goes on: only its late answers are not told.
    log.error({ action: 'session:ending-unwritten', error })
  }
}

/** Takes back a write this answer already carries: tokens stored, then the account asked for, and a sign-out in between. */
function withdrawSessionCookie(event: RequestEvent): void {
  const { headers } = event.res
  const others = headers.getSetCookie().filter(cookie => !cookie.startsWith(`${useRuntimeConfig().session.name}=`))
  headers.delete('set-cookie')
  for (const cookie of others) headers.append('set-cookie', cookie)
}

/** Whether a sign-in, a sign-out or new tokens have ended the request's session since it began. */
export async function sessionMovedMeanwhile(event: RequestEvent): Promise<boolean> {
  if (!requestHasSession(event)) return false
  const ending = await endingOf((await sessionOf(event)).generation)
  return ending?.by === 'moved' && requestBeganAt(event) < ending.at
}

/**
 * Writes the session, as `change` makes it of the one the request has.
 *
 * `starts`: the write changes who is signed in or the tokens they go by, so a
 * new generation starts with it.
 *
 * Returns whether it was written: not after another request has ended the
 * session, nor, for a write that starts nothing, when that cannot be known.
 */
export async function writeUserSession(
  event: RequestEvent,
  change: (session: Session) => Session,
  { starts = false }: { starts?: boolean } = {},
): Promise<boolean> {
  const held = requestHasSession(event)
  const { session, generation } = await sessionOf(event)
  // One this request started, nobody else has yet: it cannot have ended.
  if (held && event.context.startedGeneration !== generation) {
    const ending = await endingOf(generation)
    const refused = starts
      ? ending?.by === 'moved' && beganBeforeTold(event, ending)
      : ending !== null
    if (refused) {
      log.info('auth', 'The session ended while this request was out: not written')
      withdrawSessionCookie(event)
      return false
    }
    if (starts) await noteEnding(generation, 'moved')
  }
  const next = change(session)
  const current = starts ? randomUUID() : session.secure?.generation
  if (starts) event.context.startedGeneration = current
  await replaceUserSession(event, current ? { ...next, secure: { ...next.secure, generation: current } } : next)
  return true
}

/**
 * Ends the session and clears its cookie. `atOnce`: the request asks nobody
 * before it answers, so its answer is not a late one, and a session that has
 * expired is cleared however lately that was found.
 *
 * Returns whether the browser is left without this session: not when another
 * request has just ended it, and the browser may hold a newer one.
 */
export async function endUserSession(event: RequestEvent, by: Ending['by'], { atOnce = false } = {}): Promise<boolean> {
  if (!requestHasSession(event)) return true
  const { generation } = await sessionOf(event)
  const ending = await endingOf(generation)
  if (ending && beganBeforeTold(event, ending) && !(atOnce && ending.by === 'expired')) {
    log.info('auth', 'The session ended while this request was out: not cleared')
    withdrawSessionCookie(event)
    return false
  }
  await noteEnding(generation, by)
  await clearUserSession(event)
  return true
}
