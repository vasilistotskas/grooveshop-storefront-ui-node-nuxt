import { getAllCookieIdsString } from '#cookie-control/methods'
import { COOKIE_ID_SEPARATOR } from '#cookie-control/types'
import { optionalServiceNames } from '~~/shared/utils/optionalServices'

/** Every service a store can list, as a visitor who answered for all of them has it on record. */
const EVERY_SERVICE = optionalServiceNames({
  gaTrackingId: 'G-1',
  googleAdsConversionId: 'AW-1',
  metaPixelId: '1',
  tiktokPixelId: '1',
  openaiPixelId: '1',
  clarityProjectId: 'c',
})

/** No decision: the three consent cookies are gone, as for a visitor who never answered. */
export function resetConsent() {
  const { consentCookies } = useCookieControl()
  consentCookies.enabledIds.value = undefined
  consentCookies.services.value = undefined
  consentCookies.consent.value = undefined
}

/**
 * The visitor's decision, as the cookies hold it (the state is derived from
 * them and cannot be assigned): `given` true is an answer to the current
 * banner, for every service a store can list, with `ids` enabled. Anything else
 * is no decision, whatever `ids` say, which is what the gates read.
 */
export function setConsent(given: boolean | undefined, ids: readonly string[] = []) {
  resetConsent()
  if (!given) return
  const { consentCookies, moduleOptions } = useCookieControl()
  consentCookies.enabledIds.value = ids.join(COOKIE_ID_SEPARATOR)
  consentCookies.services.value = EVERY_SERVICE.join(COOKIE_ID_SEPARATOR)
  consentCookies.consent.value = getAllCookieIdsString(moduleOptions)
}

/** The visitor's answer on analytics: granted, or ad storage alone. */
export function setAnalyticsConsent(granted: boolean) {
  setConsent(true, granted ? ['analytics_storage'] : ['ad_storage'])
}

/** The visitor's answer on personalisation, as the banners leave it. */
export function setPersonalizationConsent(on: boolean) {
  setConsent(on, on ? ['n', 'personalization_storage'] : ['n'])
}
