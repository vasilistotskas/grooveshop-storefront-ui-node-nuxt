import type { EventHandler, EventHandlerRequest, H3Event } from 'h3'
import { defineCachedEventHandler } from 'nitropack/runtime'
import type { CachedEventHandlerOptions } from 'nitropack/types'
import { defineEventHandler } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'

/**
 * Nitro's cache options, with `shouldBypassCache` written against the
 * portable event like the handler: the question it answers ("is this
 * request one visitor's own?") is answered by the same `nuxt/server`
 * utils the handler uses (the cart session, the allauth session).
 */
export type CachedRouteOptions<Response> = Omit<CachedEventHandlerOptions<Response>, 'shouldBypassCache' | 'swr' | 'staleMaxAge'> & {
  shouldBypassCache?: (event: RequestEvent) => boolean | Promise<boolean>
} & (StaleOptions | ValidUntilOptions<Response>)

type StaleOptions = Pick<CachedEventHandlerOptions, 'swr' | 'staleMaxAge'> & { validUntil?: never }

/** For an answer that says until when it holds. */
interface ValidUntilOptions<Response> {
  /** The moments the answer stops holding at, as the API gives them; `null` for none. */
  validUntil: (answer: Awaited<Response>) => readonly (string | null | undefined)[]
  maxAge: number
  swr?: never
  staleMaxAge?: never
}

/** *handler*, whose answer says `no-store` when it stops holding within *maxAge* seconds. */
function storedWhileValid<Response>(
  handler: (event: RequestEvent) => Response,
  validUntil: ValidUntilOptions<Response>['validUntil'],
  maxAge: number,
) {
  return async (event: RequestEvent) => {
    const answer = await handler(event)
    // A refusal of Django's is an answer too (`handleError`), and Nitro stores none.
    if ((event.res.status ?? 200) >= 400) return answer
    const keptUntil = Date.now() + maxAge * 1000
    if (validUntil(answer).some(moment => moment && Date.parse(moment) < keptUntil)) {
      event.res.headers.set('Cache-Control', 'no-store')
    }
    return answer
  }
}

/**
 * A route whose responses Nitro caches, written as a `nuxt/server` handler.
 *
 * Caching is Nitro's (`defineCachedEventHandler`), as Nuxt's server-imports
 * guide says it must be: `nuxt/server` has no cache, and the Django admin
 * purges these entries by their `nitro:handlers:<name>` keys. The handler
 * itself is portable, so the route reads like every other.
 *
 * Nitro 2 types the handler it caches on h3 v1's event, which is not the
 * web-shaped `RequestEvent`; at runtime there is no difference, because
 * `nuxt/server`'s `defineEventHandler` already gives the handler the
 * portable view of that same event (`test/unit/server/utils/cachedRoute.spec.ts`).
 * The assertions below are that typing gap and nothing else. Nuxt 5 runs
 * Nitro v3, whose h3 v2 event is a `RequestEvent`: this becomes
 * `defineCachedHandler` from `nitro/cache`, with no assertion.
 *
 * With `validUntil` no entry outlives its answer. It is never served stale
 * (Nitro's `swr` is on unless it is told otherwise), and an answer with a
 * moment before `maxAge` is up says `no-store`, which Nitro does not store. So
 * the first request after that moment reaches Django, the one an open page
 * makes then included (`useAnswerExpiry`).
 *
 * `shouldBypassCache` is given the portable event too, through the same
 * bridge. `getKey` stays Nitro's: it is given h3's event, and reads it with
 * h3's helpers or from its context (`tenantCacheKey`).
 */
export function defineCachedRoute<Response>(
  handler: (event: RequestEvent) => Response,
  { shouldBypassCache, validUntil, ...options }: CachedRouteOptions<Response>,
): EventHandler<EventHandlerRequest, Response> {
  const route = (
    validUntil ? defineEventHandler(storedWhileValid(handler, validUntil, options.maxAge!)) : defineEventHandler(handler)
  ) as unknown as EventHandler<EventHandlerRequest, Response>
  return defineCachedEventHandler(route, {
    ...options,
    ...(validUntil && { swr: false }),
    ...(shouldBypassCache && {
      shouldBypassCache: defineEventHandler(shouldBypassCache) as unknown as (event: H3Event) => boolean | Promise<boolean>,
    }),
  })
}
