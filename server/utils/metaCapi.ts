import { getCookie, getRequestHeader, useRuntimeConfig } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import * as z from 'zod'
import cookieControl from '#cookie-control-options'
import { cookieList, isDecisionEffective } from '~~/runtime/cookies/methods'

/** The ad-consent category the cookie banner's advertising switch grants. */
const AD_STORAGE = 'ad_storage'

/** What Django reads a visitor's Conversions API facts from (`src/meta_capi/request_context.py`). */
const HEADERS = {
  consent: 'X-Consent-Ads',
  fbp: 'X-Meta-Fbp',
  fbc: 'X-Meta-Fbc',
} as const

/** Django's own rule: a UUID with or without hyphens (the pixel's ids have none). */
const zMetaEventId = z.union([z.guid(), z.hex().length(32)])

/**
 * What a call tells Django about the visitor's ad consent, read from the
 * request: nothing at all unless the saved decision counts for the store as it
 * is now (`isDecisionEffective`, the rule the app reads it with: it answers this
 * build's banner, and the services recorded beside it, `ncc_s`, cover every one
 * the store lists) and its enabled ids (`ncc_e`, `~`-separated) hold
 * `ad_storage`. A decision saved while the banner named other categories, or
 * before the store added a service, is no decision, so its old grant is not
 * sent, whether or not the browser has cleared it yet.
 *
 * Granted: `X-Consent-Ads`, the pixel's `_fbp` and `_fbc` cookies as written
 * (when present), and the browser's `X-Meta-Event-Id` when it is a UUID. A value
 * that is not one is dropped, not an error: the request goes on.
 *
 * Django reads these for Meta's CompleteRegistration from the request that makes
 * the account: the code of a sign-up, or a provider's sign-in. A sign-up's form
 * makes none, and consent may be withdrawn before its code, so it sends none.
 */
export function adConsentHeaders(event: RequestEvent): Record<string, string> {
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
  const eventId = zMetaEventId.safeParse(getRequestHeader(event, META_EVENT_ID_HEADER))

  return {
    [HEADERS.consent]: 'granted',
    ...(fbp ? { [HEADERS.fbp]: fbp } : {}),
    ...(fbc ? { [HEADERS.fbc]: fbc } : {}),
    ...(eventId.success ? { [META_EVENT_ID_HEADER]: eventId.data } : {}),
  }
}

/**
 * The headers that make Django report a ViewContent or AddToCart to Meta
 * beside the browser's pixel, or nothing: the store has a pixel, the visitor
 * allows advertising, the browser sent the id its own pixel event carries
 * (without it Meta would count two) and this server has the secret that proves
 * a call is its own (`storefrontProofHeaders`, on every call to Django),
 * without which Django reports none.
 */
export function browseEventHeaders(event: RequestEvent): Record<string, string> {
  if (!useRuntimeConfig().cachePurgeToken || !event.context.tenant?.metaPixelId) return {}
  const headers = adConsentHeaders(event)
  return headers[META_EVENT_ID_HEADER] ? headers : {}
}
