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
 * sealed session (`processAllAuthSession`, `handleAllAuthError`); the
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
 * The handler of every route that asks allauth: whatever it answers goes to
 * the browser without tokens. An answer it throws or forwards is stripped by
 * `server/utils/error.ts`. One that does something, never a read, may change the
 * shopper's session, which is noted while it is out (`whileSessionMayChange`).
 * `test/unit/source-rules/allauth-routes-answer-without-tokens.spec.ts`
 * fails a route that is defined without it.
 */
export function defineAllAuthHandler<T>(handler: (event: RequestEvent) => Promise<T>) {
  return defineEventHandler(async event => withoutAllAuthTokens(event.req.method === 'GET'
    ? await handler(event)
    : await whileSessionMayChange(event, () => handler(event))))
}
