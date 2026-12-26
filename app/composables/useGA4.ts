/**
 * Typed wrapper around Nuxt Scripts' ``useScriptGoogleAnalytics``.
 *
 * Why wrap?
 * 1. **Consent gating.** ``setupGoogleAnalyticsConsent`` in
 *    ``setups.ts`` flips the SDK's per-storage consent state when
 *    the cookie banner toggle changes. A shared tag can load on ads
 *    consent alone, so auth, newsletter, list and promotion events also check analytics
 *    consent before queueing. Every event requires a measurement id.
 * 2. **Spec-correct event names.** GA4 silently drops unknown
 *    parameters, so we surface custom events alongside the Recommended Event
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
    | 'newsletter_subscribe'
    | 'generate_lead'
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
  function trackWithConsent(name: GA4EventName, data: GA4Payload) {
    if (canTrack.value) gtag(name, data)
  }

  const trackViewItemList = (data: GA4ItemListData) =>
    trackWithConsent('view_item_list', data)

  const trackSelectItem = (data: GA4SelectItemData) =>
    trackWithConsent('select_item', data)

  const trackViewPromotion = (data: GA4PromotionData) =>
    trackWithConsent('view_promotion', data)

  const trackSelectPromotion = (data: GA4PromotionData) =>
    trackWithConsent('select_promotion', data)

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

  const trackSignUp = (data?: GA4SignUpData) => trackWithConsent('sign_up', data ?? {})

  const trackLogin = (data?: GA4LoginData) => trackWithConsent('login', data ?? {})

  const trackNewsletterSubscribe = (data: GA4NewsletterSubscribeData) =>
    trackWithConsent('newsletter_subscribe', data)

  /** A form of the store's own was sent. Nothing of it: neither what it asks nor what was answered. */
  const trackLead = () => trackWithConsent('generate_lead', {})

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
    trackNewsletterSubscribe,
    trackLead,
    trackCheckoutError,
  }
}

/** GA4's reading of "seen": half of the creative or list is on screen. */
const SEEN_SHARE = 0.5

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
      if (entry.isIntersecting && entry.intersectionRatio >= SEEN_SHARE && entry.target instanceof HTMLElement && active.value.includes(entry.target)) {
        view(entry.target)
      }
    }
  }, { threshold: SEEN_SHARE })
}

/**
 * The share of a list that must be on screen: half of it, or as much of it as fills half the
 * screen when it is taller than the screen (a 12-card listing on a phone never shows half of itself).
 */
function listSeenShare(list: number, screen: number) {
  return list > screen ? SEEN_SHARE * screen / list : SEEN_SHARE
}

/**
 * `useGA4Visibility` for one list. The observer is told only when a threshold is crossed, so its
 * threshold is the list's own share: learnt from each report, and measured again whenever the list
 * or the window changes size, since a list that grows while half-seen would never cross a stale one.
 */
export function useGA4ListVisibility(
  canTrack: Readonly<Ref<boolean>>,
  target: () => HTMLElement | undefined,
  view: () => void,
) {
  if (import.meta.server) return
  const element = computed(() => canTrack.value ? target() : undefined)
  const share = ref(SEEN_SHARE)
  const measure = () => {
    if (element.value) share.value = listSeenShare(element.value.getBoundingClientRect().height, window.innerHeight)
  }
  useResizeObserver(element, measure)
  useEventListener('resize', measure)
  watch([element, share], ([list, at], _, onCleanup) => {
    if (!list) return
    const observer = new IntersectionObserver((entries) => {
      const entry = entries.at(-1)
      if (!entry || element.value !== list) return
      const needed = listSeenShare(entry.boundingClientRect.height, entry.rootBounds?.height ?? window.innerHeight)
      if (entry.isIntersecting && entry.intersectionRatio >= needed) view()
      else share.value = needed
    }, { threshold: [0, at] })
    observer.observe(list)
    onCleanup(() => observer.disconnect())
  }, { immediate: true, flush: 'post' })
}
