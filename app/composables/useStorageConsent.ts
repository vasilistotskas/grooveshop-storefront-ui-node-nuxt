/**
 * The consent gates every tracker and every stored advertising id read: the
 * pixels and tags (`setups.ts`), the GA4 client context sent with an order
 * (`useGA4`) and the stored Google Ads click id (`useGoogleAdsClickId`). One
 * rule, so a tag and the data sent beside it can never disagree.
 */

/**
 * Reactive "the customer granted this category" gate: the user has
 * explicitly accepted the banner AND the category is enabled. Either gate
 * alone is insufficient:
 *
 * * isConsentGiven only flips true after the user clicks the banner
 *   so we don't fire pixel events for visitors who never made a
 *   choice.
 * * Even when the banner is acknowledged, the user can deselect the
 *   category via "Manage preferences" — we honour that choice.
 */
export function useStorageConsent(category: 'ad_storage' | 'analytics_storage') {
  const { cookiesEnabledIds, isConsentGiven } = useCookieControl()
  const trackingAllowed = useTrackingAllowed()
  return computed(() =>
    !!(
      trackingAllowed.value
      && isConsentGiven.value
      && cookiesEnabledIds.value?.includes(category)
    ),
  )
}

/**
 * No tracker runs while the address holds a secret (`isPrivateUrl`): each sends
 * the address with its hits. Those pages are reached from outside, in a new
 * document, so a tracker has not loaded yet, and it loads once the visitor moves
 * on. The browser's address is read beside the router's because the router is
 * still at its start location while `app.vue` sets up.
 */
export function useTrackingAllowed() {
  const router = useRouter()
  return computed(() =>
    !isPrivateUrl(router.currentRoute.value.fullPath)
    && !isPrivateUrl(window.location.pathname + window.location.search),
  )
}
