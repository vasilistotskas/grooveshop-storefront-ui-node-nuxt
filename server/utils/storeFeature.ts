import { createError } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'

/**
 * Whether a store feature is on for the request's store — the Nitro
 * twin of `useStoreFeature`, over the tenant `0.tenant.ts` resolved
 * into `event.context.tenant`. A route that proxies a feature's API
 * answers 404 for a store without it instead of asking Django to
 * refuse (and log `feature_gate:refused`).
 */
export function eventStoreFeature(
  event: Pick<RequestEvent, 'context'>,
  name: StoreFeatureName,
): boolean {
  return storeFeatureOn(event.context.tenant, name)
}

/**
 * 404 for a store without every one of `names`, before Django is asked: the
 * route proxies their API, which Django refuses too. A cached route asks
 * without the visitor's headers, so a walk of it by a stranger would reach
 * Django uncached and be logged as a refusal of the store's own.
 */
export function requireStoreFeature(
  event: Pick<RequestEvent, 'context'>,
  ...names: StoreFeatureName[]
): void {
  if (!names.every(name => eventStoreFeature(event, name))) {
    throw createError({ status: 404, statusText: 'Not Found' })
  }
}
