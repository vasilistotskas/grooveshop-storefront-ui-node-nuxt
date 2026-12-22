import { getCookie, getRequestHeader } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import * as z from 'zod'
import cookieControl from '#cookie-control-options'
import { cookieList, isDecisionEffective } from '~~/runtime/cookies/methods'

/** The ad-consent category the cookie banner's advertising switch grants. */
const AD_STORAGE = 'ad_storage'

/**
 * The headers that carry a signup's ad-consent facts to Django, whose
 * `user_signed_up` receiver sends Meta's CompleteRegistration only for
 * `X-Consent-Ads: granted`. `X-Meta-Event-Id` is the browser leg's event
 * id, so Meta counts the browser and server events once.
 */
export const SIGNUP_CONSENT_HEADERS = {
  consent: 'X-Consent-Ads',
  fbp: 'X-Meta-Fbp',
  fbc: 'X-Meta-Fbc',
  eventId: 'X-Meta-Event-Id',
} as const

const zMetaEventId = z.uuid()

/**
 * What the signup call tells Django about the visitor's ad consent, read
 * from the request: nothing at all unless the saved decision counts for the
 * store as it is now (`isDecisionEffective`, the rule the app reads it with:
 * it answers this build's banner, and the services recorded beside it, `ncc_s`,
 * cover every one the store lists) and its enabled ids (`ncc_e`,
 * `~`-separated) hold `ad_storage`. A decision saved while the banner named
 * other categories, or before the store added a service, is no decision, so its
 * old grant is not sent, whether or not the browser has cleared it yet.
 *
 * Granted: `X-Consent-Ads`, the pixel's `_fbp` and `_fbc` cookies as
 * written (when present), and the browser's `X-Meta-Event-Id` when it is a
 * UUID. A value that is not one is dropped, not an error: the signup goes
 * on and Django falls back to its own event id.
 */
export function signupConsentHeaders(event: RequestEvent): Record<string, string> {
  const decided = isDecisionEffective(
    getCookie(event, cookieControl.cookieNameIsConsentGiven),
    getCookie(event, cookieControl.cookieNameConsentServices),
    optionalServiceNames(event.context.tenant),
    cookieControl,
  )
  if (!decided) return {}
  const enabledIds = cookieList(getCookie(event, cookieControl.cookieNameCookiesEnabledIds))
  if (!enabledIds?.includes(AD_STORAGE)) return {}

  const fbp = getCookie(event, '_fbp')
  const fbc = getCookie(event, '_fbc')
  const eventId = zMetaEventId.safeParse(getRequestHeader(event, SIGNUP_CONSENT_HEADERS.eventId))

  return {
    [SIGNUP_CONSENT_HEADERS.consent]: 'granted',
    ...(fbp ? { [SIGNUP_CONSENT_HEADERS.fbp]: fbp } : {}),
    ...(fbc ? { [SIGNUP_CONSENT_HEADERS.fbc]: fbc } : {}),
    ...(eventId.success ? { [SIGNUP_CONSENT_HEADERS.eventId]: eventId.data } : {}),
  }
}
