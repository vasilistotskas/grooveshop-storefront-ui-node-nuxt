/** The visitor's answer on analytics: granted, or ad storage alone. */
export function setAnalyticsConsent(granted: boolean) {
  const { cookiesEnabledIds, isConsentGiven } = useCookieControl()
  isConsentGiven.value = true
  cookiesEnabledIds.value = granted ? ['analytics_storage'] : ['ad_storage']
}

/** The visitor's answer on personalisation, as the banners leave it. */
export function setPersonalizationConsent(on: boolean) {
  const { cookiesEnabledIds, isConsentGiven } = useCookieControl()
  isConsentGiven.value = on
  cookiesEnabledIds.value = on ? ['n', 'personalization_storage'] : ['n']
}
