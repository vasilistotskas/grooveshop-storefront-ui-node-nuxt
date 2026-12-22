import { deleteCookie, getCookie } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'

/**
 * The header a request that can create an account carries when the shopper
 * refused marketing email. `answered` is what the request's own form says
 * (`marketing_opt_out`): it wins over the refusal kept from an earlier choice
 * of a provider, so a box unticked since is never sent as a refusal. A
 * request with no form (a provider's token) has only the kept one.
 */
export function marketingOptOutHeaders(event: RequestEvent, answered?: boolean): Record<string, string> {
  const refused = answered ?? getCookie(event, MARKETING_OPT_OUT_COOKIE) === MARKETING_OPT_OUT_REFUSED
  return refused ? { [MARKETING_OPT_OUT_HEADER]: '1' } : {}
}

/** Drop the kept refusal: someone signed in in this browser, so it has no further use. */
export function forgetMarketingOptOut(event: RequestEvent): void {
  if (getCookie(event, MARKETING_OPT_OUT_COOKIE) === undefined) return
  deleteCookie(event, MARKETING_OPT_OUT_COOKIE, { path: '/' })
}
