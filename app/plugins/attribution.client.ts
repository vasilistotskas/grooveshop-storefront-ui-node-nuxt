/**
 * Captures the landing page's traffic source for the order it may lead
 * to (see `useOrderAttribution`). Once per page load, and straight from
 * `window.location` at plugin time: that is the URL the browser landed
 * on, before any client navigation could replace it — a deferred read
 * (`onNuxtReady`) would record the second page when the shopper clicks
 * on before the idle callback fires. The landing query survives to this
 * point: browser-language detection is off (`detectBrowserLanguage:
 * false`), so no i18n redirect replaces the URL, and the server's www /
 * canonical-host redirects keep `event.path`, query included.
 *
 * Stored only on a store that can take an order: the value travels with
 * the order and nothing else reads it, so on a store with the cart off
 * it was storage on the visitor's device with no use at all. The gate
 * is the `cart` feature (`TenantConfig.features`), read from the
 * tenant state: this plugin runs before the tenant store is filled.
 */
let stopAdConsentWatch: (() => void) | undefined

export default defineNuxtPlugin({
  name: 'attribution',
  parallel: true,
  setup() {
    // The page builder's pages are no shopper's landing (`useBuilderSurface`).
    if (useBuilderSurface()) return
    const { capture } = useOrderAttribution()
    const googleAdsClickId = useGoogleAdsClickId()
    const { location } = window
    const landing = {
      query: Object.fromEntries(new URLSearchParams(location.search)),
      referrer: document.referrer,
      landingPath: location.pathname,
      ownOrigin: location.origin,
    }

    const takesOrders = storeFeatureOn(useTenant().value, 'cart')
    if (takesOrders) capture(landing)

    // Google Ads click ids are persistent first-party storage gated on
    // `ad_storage`: capture on landing when granted (or once the visitor
    // accepts on the landing page), and clear immediately on withdrawal or
    // when consent is absent. The landing is captured once per grant, and
    // never from a private address (`/checkout/success/`...): leaving one
    // later must not store the landing's click again over a newer one. The
    // shopper's consent stands there, so the stored click is kept for their
    // later orders. An expired one is dropped on every visit, not only at
    // checkout.
    const adConsentGranted = useConsentGranted('ad_storage')
    const adStorageAllowed = useStorageConsent('ad_storage')
    let landingCaptured = false
    stopAdConsentWatch?.()
    stopAdConsentWatch = watch(adConsentGranted, (granted) => {
      if (!granted) {
        googleAdsClickId.clear()
        landingCaptured = false
        return
      }
      googleAdsClickId.dropExpired()
      if (landingCaptured) return
      landingCaptured = true
      if (adStorageAllowed.value && takesOrders) googleAdsClickId.capture(landing.query)
    }, { immediate: true })
  },
})
