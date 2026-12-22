import { deleteCookie, getCookie } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'

/** The invitation this browser keeps, when it is a code (`REFERRAL_CODE_PATTERN`). */
export function referralCodeOf(event: RequestEvent): string | undefined {
  const code = getCookie(event, REFERRAL_COOKIE)
  return code && REFERRAL_CODE_PATTERN.test(code) ? code : undefined
}

/**
 * The header a request that can create an account or prove its address
 * carries, so Django knows who invited the shopper. Empty without an
 * invitation; Django ignores a code nobody has, so it never stops a signup.
 */
export function referralHeaders(event: RequestEvent): Record<string, string> {
  const code = referralCodeOf(event)
  return code ? { [REFERRAL_HEADER]: code } : {}
}

/** Drop the invitation: someone signed in in this browser, so it has no further use. */
export function forgetReferralCode(event: RequestEvent): void {
  if (getCookie(event, REFERRAL_COOKIE) === undefined) return
  deleteCookie(event, REFERRAL_COOKIE, { path: '/' })
}
