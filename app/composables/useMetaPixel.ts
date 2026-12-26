/**
 * Typed wrapper around Nuxt Scripts' ``useScriptMetaPixel``.
 *
 * Why wrap?
 * 1. **Consent gating.** The pixel must not fire until the customer
 *    granted ``ad_storage`` consent through the cookie banner.
 *    ``setupMetaPixelConsent`` in ``setups.ts`` flips the SDK's
 *    consent state when the toggle changes; this composable
 *    short-circuits when the pixel id is missing or consent isn't
 *    granted yet.
 * 2. **Server-side deduplication.** Every ``track*`` method accepts
 *    (and auto-mints) an ``eventID`` so the server-side Conversions
 *    API dispatcher can post the matching server event with the
 *    same id — Meta then dedups the pair and counts one event.
 * 3. **No-op posture in dev / SSR.** Nuxt Scripts already returns a
 *    proxy that's a noop in those contexts; we lean on it so call
 *    sites don't have to ``import.meta.client``-guard.
 *
 * Browser-only events (Search, AddPaymentInfo, BlogRead) live entirely in
 * this file — the server side does not also post them. Browser+server
 * events (ViewContent, AddToCart, InitiateCheckout, Purchase, Refund,
 * CompleteRegistration) need the same eventID on both legs:
 *
 * - InitiateCheckout/Purchase ids are minted at order creation and stored
 *   on the order, so the success page reads them back from
 *   ``order.metaEventIds``.
 * - For AddToCart the browser mints the id before the request that makes the
 *   event and sends it as ``X-Meta-Event-Id`` (the cart store with
 *   ``serverEventId``).
 * - For CompleteRegistration Django mints it and says it on the answer that
 *   signs the new customer in (``meta.signed_up_event_id``), where the auth
 *   plugin reads it. The browser keeps none: a reload between the form and the
 *   code would lose it, and Meta would count two.
 * - ViewContent has no request of its own to ride: ``trackViewContent``
 *   reports the server leg itself, once advertising is allowed.
 *
 * The server leg is sent only with a pixel and advertising consent.
 */

const NOOP_PROXY = new Proxy(() => undefined, {
  get: () => () => undefined,
  apply: () => undefined,
})

type FbqEventName
  = | 'PageView'
    | 'ViewContent'
    | 'AddToCart'
    | 'AddPaymentInfo'
    | 'InitiateCheckout'
    | 'Purchase'
    | 'Search'
    | 'CompleteRegistration'
    | 'Lead'
    | 'Subscribe'

/**
 * 32 hex characters, the form the server routes accept (`zMetaEventId`).
 * `getRandomValues` and not `randomUUID`, which a page served over plain
 * HTTP does not have.
 */
const newEventId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')

export function useMetaPixel() {
  const tenantStore = useTenantStore()
  // Tenant-only — no platform/env fallback (every tenant provisions its
  // own Pixel; a shared id would mix ad accounts across merchants).
  const pixelId = tenantStore.metaPixelId

  const isProvisioned = !!pixelId

  // ``useScriptMetaPixel`` is auto-imported by @nuxt/scripts. The
  // consent-gated registration happens once in
  // ``setupMetaPixelConsent`` from ``app.vue`` setup; calls here
  // dedup against ``head._scripts['metaPixel']`` and return the same
  // proxy.
  //
  // ``trigger: 'manual'`` is load-bearing: unhead re-arms the trigger
  // of EVERY duplicate ``useScript`` call on the existing script
  // (``prevScript.setupTriggerHandler(options.trigger)``), and a call
  // without an explicit trigger inherits @nuxt/scripts' module
  // default ``'onNuxtReady'``. This composable is captured at
  // Pinia-store setup (``plugins/setup.ts`` instantiates the cart
  // store during the plugin phase, BEFORE ``app.vue`` setup), so
  // omitting the trigger here attached an unconditional app-ready
  // load that silently bypassed the cookie-consent gate — fbevents.js
  // loaded and fired PageView before the banner was answered
  // (observed in production, 2026-07-02). ``'manual'`` arms nothing,
  // so only the consent trigger from ``setups.ts`` can ever initiate
  // the load; events queue on the ``window.fbq`` stub until then.
  //
  // SSR guard: ``@nuxt/scripts >= 1.2`` removed the implicit SSR
  // no-op posture of the registry proxy — accessing ``.proxy.fbq``
  // now eagerly invokes the registry's ``use()`` which dereferences
  // ``window.fbq`` and throws ``Cannot read properties of undefined``
  // during prerender / SSR. We restore the documented no-op posture
  // by short-circuiting to ``NOOP_PROXY`` on the server. All tracking
  // events are browser-side anyway (events fired from stores/pages
  // run after hydration; server-side Conversions API events are
  // dispatched independently via the backend).
  const proxy = isProvisioned && import.meta.client
    ? useScriptMetaPixel({
      id: pixelId,
      // bundle:false — never fetch the vendor script into the shared
      // image at build time; per-tenant analytics load from the vendor
      // at runtime.
      scriptOptions: { trigger: 'manual', bundle: false },
    }).proxy
    : { fbq: NOOP_PROXY }

  /**
   * The id an event's server copy is to carry, or nothing when the server is
   * not to be told: without a pixel or advertising consent the request that
   * would carry it says nothing about the visitor.
   */
  const serverEventId = (): string | undefined =>
    isProvisioned && useStorageConsent('ad_storage').value ? newEventId() : undefined

  /**
   * Runs `send` once advertising is allowed: now, or when the visitor allows
   * it later on this document, which is when the pixel sends the events it
   * has queued. Outlives the page that made the event, as the queue does.
   */
  function whenAdAllowed(send: () => Promise<void>) {
    const scope = effectScope(true)
    scope.run(() => {
      // Not `flush: 'sync'`: the server judges consent by the request's
      // cookies, and their writes are queued by the same change, before this.
      watch(useStorageConsent('ad_storage'), (granted) => {
        if (!granted) return
        scope.stop()
        void send()
      }, { immediate: true })
    })
  }

  async function reportViewContent(productId: number, eventId: string) {
    try {
      await $api('/api/meta-capi/view-content', {
        method: 'POST',
        body: { productId },
        headers: { [META_EVENT_ID_HEADER]: eventId },
        // The visitor may already be leaving the page.
        keepalive: true,
      })
    }
    catch (error) {
      log.warn({ action: 'meta:viewContent', error })
    }
  }

  const fbq = (
    cmd: 'track' | 'trackCustom',
    name: FbqEventName | string,
    data?: MetaCommonData,
    options?: MetaTrackOptions,
  ): string | undefined => {
    if (!isProvisioned) return undefined
    const eventID = options?.eventID || newEventId()
    proxy.fbq(cmd, name, toMetaPayload(data), { eventID })
    return eventID
  }

  const trackViewContent = (data: MetaCommonData, productId: number) => {
    const eventID = fbq('track', 'ViewContent', data)
    if (eventID) whenAdAllowed(() => reportViewContent(productId, eventID))
    return eventID
  }

  const trackAddToCart = (data: MetaCommonData, options?: MetaTrackOptions) =>
    fbq('track', 'AddToCart', data, options)

  const trackInitiateCheckout = (
    data: MetaCommonData,
    options?: MetaTrackOptions,
  ) => fbq('track', 'InitiateCheckout', data, options)

  const trackAddPaymentInfo = (
    data: MetaCommonData,
    options?: MetaTrackOptions,
  ) => fbq('track', 'AddPaymentInfo', data, options)

  const trackPurchase = (data: MetaCommonData, options?: MetaTrackOptions) =>
    fbq('track', 'Purchase', data, options)

  const trackSearch = (data: MetaCommonData, options?: MetaTrackOptions) =>
    fbq('track', 'Search', data, options)

  const trackCompleteRegistration = (
    data?: MetaCommonData,
    options?: MetaTrackOptions,
  ) => fbq('track', 'CompleteRegistration', data, options)

  const trackLead = (data?: MetaCommonData, options?: MetaTrackOptions) =>
    fbq('track', 'Lead', data, options)

  /**
   * A shopper read a blog post (`useArticleRead` says when). Meta has no
   * standard event for that, so it is a custom one, sent with
   * `trackCustom`: its name is a string of at most 50 characters, and
   * parameter keys hold no spaces
   * (https://developers.facebook.com/docs/meta-pixel/implementation/conversion-tracking,
   * "Custom events" and "Parameters").
   */
  const trackBlogRead = (
    data: Pick<MetaCommonData, 'contentName' | 'contentCategory' | 'contentIds'>,
  ) => fbq('trackCustom', 'BlogRead', data)

  return {
    isProvisioned,
    newEventId,
    serverEventId,
    trackViewContent,
    trackAddToCart,
    trackInitiateCheckout,
    trackAddPaymentInfo,
    trackPurchase,
    trackSearch,
    trackCompleteRegistration,
    trackLead,
    trackBlogRead,
  }
}
