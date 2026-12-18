/**
 * Typed wrapper around Nuxt Scripts' ``useScriptGoogleAnalytics``.
 *
 * Why wrap?
 * 1. **Consent gating.** ``setupGoogleAnalyticsConsent`` in
 *    ``setups.ts`` flips the SDK's per-storage consent state when
 *    the cookie banner toggle changes. A shared tag can load on ads
 *    consent alone, so list and promotion events also check analytics
 *    consent before queueing. Every event requires a measurement id.
 * 2. **Spec-correct event names.** GA4 silently drops unknown
 *    parameters, so we surface only the official Recommended Event
 *    catalogue (``view_item``, ``add_to_cart``, ``begin_checkout``,
 *    ``purchase`` …) with typed parameter shapes.
 * 3. **No-op posture in dev / SSR.** Nuxt Scripts already returns a
 *    proxy that's a noop in those contexts; we lean on it so call
 *    sites don't have to ``import.meta.client``-guard.
 *
 * Reference:
 * https://developers.google.com/analytics/devguides/collection/ga4/reference/events
 */

type GA4EventName
  = | 'page_view'
    | 'view_item'
    | 'view_item_list'
    | 'select_item'
    | 'view_promotion'
    | 'select_promotion'
    | 'add_to_cart'
    | 'remove_from_cart'
    | 'view_cart'
    | 'begin_checkout'
    | 'add_shipping_info'
    | 'add_payment_info'
    | 'purchase'
    | 'refund'
    | 'search'
    | 'sign_up'
    | 'login'
    | 'checkout_error'

type GA4Payload = Record<string, unknown>

function gtagGetField(
  tag: (...args: unknown[]) => void,
  gaId: string,
  field: 'client_id' | 'session_id',
  timeoutMs: number,
): Promise<string | undefined> {
  return new Promise((resolve) => {
    let settled = false
    const finish = (value: unknown) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (typeof value === 'string') resolve(value)
      else if (typeof value === 'number' && Number.isFinite(value)) resolve(String(value))
      else resolve(undefined)
    }
    const timer = setTimeout(() => finish(undefined), timeoutMs)
    try {
      tag('get', gaId, field, finish)
    }
    catch {
      finish(undefined)
    }
  })
}

export function useGA4() {
  // The tag is owned by useGoogleTag: one registration shape, tenant-only
  // ids, `trigger: 'manual'` so this consumer never re-arms an early
  // load, and the same denied-by-default consent block everywhere.
  // Before this the composable carried its own registration with
  // `trigger: 'onNuxtReady'` and a platform env fallback for the id —
  // the former silently defeated the interaction/5s trigger in
  // setupGoogleAnalyticsConsent, the latter contradicted the rule that
  // no store-facing id falls back to the platform's.
  const { gaId, gtag: tag } = useGoogleTag()
  const { cookiesEnabledIds } = useCookieControl()
  const analyticsConsent = useStorageConsent('analytics_storage')
  const isProvisioned = !!gaId

  const gtag = (name: GA4EventName, params?: GA4Payload): void => {
    if (!isProvisioned) return
    tag('event', name, params ?? {})
  }

  /**
   * Reads the active `gtag.js` client and session ids for server-side GA4
   * Measurement Protocol reporting at order submission.
   *
   * Returns `undefined` when analytics consent is not granted (before or
   * after the tag answers), the store has no GA4 measurement id, the tag is
   * blocked/unavailable within `GA4_GET_TIMEOUT_MS`, or `client_id` is
   * missing/malformed. Never reads `_ga` cookies and never invents a
   * `sessionId`.
   */
  const getClientContext = async (): Promise<Ga4ContextRequest | undefined> => {
    if (!import.meta.client || !isProvisioned) return undefined
    if (!analyticsConsent.value) return undefined

    const [rawClientId, rawSessionId] = await Promise.all([
      gtagGetField(tag, gaId, 'client_id', GA4_GET_TIMEOUT_MS),
      gtagGetField(tag, gaId, 'session_id', GA4_GET_TIMEOUT_MS),
    ])

    // Consent as it stands once the tag answered: withdrawn meanwhile, the
    // order carries nothing of it.
    if (!analyticsConsent.value) return undefined
    const enabled = cookiesEnabledIds.value ?? []
    if (!rawClientId || !GA4_CLIENT_ID_PATTERN.test(rawClientId)) return undefined

    const sessionId = rawSessionId && GA4_SESSION_ID_PATTERN.test(rawSessionId)
      ? rawSessionId
      : undefined

    return {
      clientId: rawClientId,
      ...(sessionId ? { sessionId } : {}),
      adUserData: enabled.includes('ad_user_data'),
      adPersonalization: enabled.includes('ad_personalization'),
    }
  }

  const trackViewItem = (data: GA4CommonData) => gtag('view_item', data)

  // Ads consent alone can load the shared tag. These events must never
  // reach its queue until the shopper grants analytics consent.
  const canTrack = computed(() => import.meta.client && isProvisioned && analyticsConsent.value)
  function trackMerchandising(name: GA4EventName, data: GA4Payload) {
    if (canTrack.value) gtag(name, data)
  }

  const trackViewItemList = (data: GA4ItemListData) =>
    trackMerchandising('view_item_list', data)

  const trackSelectItem = (data: GA4SelectItemData) =>
    trackMerchandising('select_item', data)

  const trackViewPromotion = (data: GA4PromotionData) =>
    trackMerchandising('view_promotion', data)

  const trackSelectPromotion = (data: GA4PromotionData) =>
    trackMerchandising('select_promotion', data)

  const trackAddToCart = (data: GA4CommonData) => gtag('add_to_cart', data)

  const trackRemoveFromCart = (data: GA4CommonData) =>
    gtag('remove_from_cart', data)

  const trackViewCart = (data: GA4CommonData) => gtag('view_cart', data)

  const trackBeginCheckout = (data: GA4CheckoutData) =>
    gtag('begin_checkout', data)

  const trackAddShippingInfo = (data: GA4ShippingData) =>
    gtag('add_shipping_info', data)

  const trackAddPaymentInfo = (data: GA4PaymentData) =>
    gtag('add_payment_info', data)

  const trackPurchase = (data: GA4PurchaseData) => gtag('purchase', data)

  const trackRefund = (data: GA4RefundData) => gtag('refund', data)

  const trackSearch = (data: GA4SearchData) => gtag('search', data)

  const trackSignUp = (data?: GA4SignUpData) => gtag('sign_up', data ?? {})

  const trackLogin = (data?: GA4LoginData) => gtag('login', data ?? {})

  const trackCheckoutError = (data: GA4CheckoutErrorData) =>
    gtag('checkout_error', data)

  return {
    isProvisioned,
    canTrack,
    getClientContext,
    trackViewItem,
    trackViewItemList,
    trackSelectItem,
    trackViewPromotion,
    trackSelectPromotion,
    trackAddToCart,
    trackRemoveFromCart,
    trackViewCart,
    trackBeginCheckout,
    trackAddShippingInfo,
    trackAddPaymentInfo,
    trackPurchase,
    trackRefund,
    trackSearch,
    trackSignUp,
    trackLogin,
    trackCheckoutError,
  }
}

/** Seen: half of the element is on screen, or half of the screen is the element when it is bigger than the screen (a long product list never shows half of itself). */
const SEEN_SHARE = 0.5
/** The ratios the observer reports at. A list many screens long only crosses small ones. */
const VISIBILITY_STEPS = Array.from({ length: 101 }, (_, step) => step / 100)

function area(rect: { width: number, height: number }) {
  return rect.width * rect.height
}

function seen(entry: IntersectionObserverEntry) {
  const screen = entry.rootBounds ?? { width: window.innerWidth, height: window.innerHeight }
  return area(entry.intersectionRect) >= SEEN_SHARE * Math.min(area(entry.boundingClientRect), area(screen))
}

/** Start observing on consent, including content already on screen. Ignore stale deliveries. */
export function useGA4Visibility(
  canTrack: Readonly<Ref<boolean>>,
  targets: () => HTMLElement[],
  view: (element: Element) => void,
) {
  if (import.meta.server) return
  const active = computed(() => canTrack.value ? targets() : [])
  useIntersectionObserver(active, (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting && seen(entry) && entry.target instanceof HTMLElement && active.value.includes(entry.target)) {
        view(entry.target)
      }
    }
  }, { threshold: VISIBILITY_STEPS })
}
