import type { output, ZodType } from 'zod'
import { defineEventHandler } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'

type AllAuthTokenName = 'session_token' | 'access_token'

type MetaWithoutTokens<M> = M extends object ? Omit<M, AllAuthTokenName> : M

/** An allauth body as the browser gets it: no `meta`, however deep, has a place for a token. */
export type WithoutAllAuthTokens<T> = T extends object
  ? { [K in keyof T]: K extends 'meta' ? MetaWithoutTokens<T[K]> : WithoutAllAuthTokens<T[K]> }
  : T

/**
 * An allauth body without the session and access tokens in its `meta`, or in
 * the `meta` of anything it wraps.
 * Django hands them to the storefront's server, which keeps them in the
 * sealed session (`storeAllAuthTokens`); the
 * browser never needs one, and a token it holds is one a script on the
 * page can read.
 */
export function withoutAllAuthTokens<T>(body: T): WithoutAllAuthTokens<T> {
  if (Array.isArray(body)) return body.map(item => withoutAllAuthTokens(item)) as WithoutAllAuthTokens<T>
  if (typeof body !== 'object' || body === null) return body as WithoutAllAuthTokens<T>
  return Object.fromEntries(Object.entries(body).map(([key, value]) => [
    key,
    key === 'meta' && typeof value === 'object' && value !== null
      ? Object.fromEntries(Object.entries(value).filter(([name]) => name !== 'session_token' && name !== 'access_token'))
      : withoutAllAuthTokens(value),
  ])) as WithoutAllAuthTokens<T>
}

/**
 * Keeps the tokens first: Django says a new name once, and an answer that does
 * not fit its schema must not lose it. They are read from the answer as it came:
 * some operations (TOTP and passkeys) describe only their own fields in `meta`.
 */
export async function parseAllAuthAnswer<S extends ZodType>(event: RequestEvent, body: unknown, schema: S) {
  const stored = await storeAllAuthTokens(event, body)
  const answer = await parseDataAs(body, schema)
  if (stored) await processAllAuthSession(event, answer)
  return answer
}

/**
 * The handler of every route that asks allauth: whatever it answers goes to
 * the browser without tokens. An answer it throws or forwards is stripped by
 * `server/utils/error.ts`. Reads can replace tokens. A mutation is also noted
 * while it is out (`whileSessionMayChange`).
 * `test/unit/source-rules/allauth-routes-answer-without-tokens.spec.ts`
 * fails a route that is defined without it.
 */
export function defineAllAuthHandler<T>(handler: (
  event: RequestEvent,
  parse: <S extends ZodType>(body: unknown, schema: S) => Promise<output<S>>,
) => Promise<T>) {
  return defineEventHandler(async (event) => {
    const parse = <S extends ZodType>(body: unknown, schema: S) => parseAllAuthAnswer(event, body, schema)
    const run = () => handler(event, parse)
    return withoutAllAuthTokens(event.req.method === 'GET' ? await run() : await whileSessionMayChange(event, run))
  })
}
