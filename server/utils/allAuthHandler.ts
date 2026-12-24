import { defineEventHandler } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'

type AllAuthTokenName = 'session_token' | 'access_token'

type MetaWithoutTokens<M> = M extends object ? Omit<M, AllAuthTokenName> : M

/** An allauth body as the browser gets it: its `meta` has no place for a token. */
export type WithoutAllAuthTokens<T> = T extends { meta?: object }
  ? { [K in keyof T]: K extends 'meta' ? MetaWithoutTokens<T[K]> : T[K] }
  : T

/**
 * An allauth body without the session and access tokens in its `meta`.
 * Django hands them to the storefront's server, which keeps them in the
 * sealed session (`processAllAuthSession`, `handleAllAuthError`); the
 * browser never needs one, and a token it holds is one a script on the
 * page can read.
 */
export function withoutAllAuthTokens<T>(body: T): WithoutAllAuthTokens<T> {
  if (typeof body !== 'object' || body === null || !('meta' in body) || typeof body.meta !== 'object' || body.meta === null) {
    return body as WithoutAllAuthTokens<T>
  }
  const meta = Object.entries(body.meta).filter(([name]) => name !== 'session_token' && name !== 'access_token')
  return { ...body, meta: Object.fromEntries(meta) } as WithoutAllAuthTokens<T>
}

/**
 * The handler of every route that asks allauth: whatever it answers goes to
 * the browser without tokens. An answer it throws or forwards is stripped by
 * `server/utils/error.ts`.
 * `test/unit/source-rules/allauth-routes-answer-without-tokens.spec.ts`
 * fails a route that is defined without it.
 */
export function defineAllAuthHandler<T>(handler: (event: RequestEvent) => Promise<T>) {
  return defineEventHandler(async event => withoutAllAuthTokens(await handler(event)))
}
