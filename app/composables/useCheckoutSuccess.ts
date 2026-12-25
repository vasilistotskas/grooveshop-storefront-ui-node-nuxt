/**
 * Everything the order confirmation does that is not its drawing: the
 * order (by the uuid in the route; a missing one is a 404), whether the
 * shopper just came from checkout, the payment's confirmation (polled
 * while the provider's webhook is on its way), the cart cleared once per
 * order, the analytics pixels' purchase event, a few of the store's
 * guides to read while the parcel travels, and for a signed-out buyer on
 * a store with accounts the offer to save their details in one.
 *
 * An order that belongs to an account (one whose address that account has
 * verified, `order.guest_claim` in Django) no longer opens by its uuid
 * signed out: Django answers 403 `order_access_denied`, and the page asks
 * the shopper to sign in (`signInRequired`) instead of a 404.
 *
 * An order that could not be read (no answer in time, a 5xx) is not a missing
 * one, and the shopper may have just paid: `stillChecking`, never a 404.
 *
 * Shared by every drawing of the page (`Storefront/CheckoutSuccess.vue`
 * and the webside copy), so a fix to what the page does lands
 * once. Call it from a body's `<script setup>`, before the first `await`.
 */
export interface CheckoutSuccessOptions {
  /** How many of the store's guides the page shows. */
  guideCount: number
}

/**
 * How the page waits for an online payment's confirmation, which the
 * provider's webhook writes on the order. First every `PAYMENT_POLL_MS`, as
 * many times as that webhook usually takes (`PAYMENT_POLLS`: Viva's can be
 * slow, Stripe's is typically fast), while the page says it is verifying.
 * Then the page says the payment is processing ("can take a few minutes")
 * and asks every `PAYMENT_SLOW_POLL_MS` until `PAYMENT_WAIT_MS` after it
 * began, so a webhook that lands later still turns the page to paid and
 * reports the purchase to the browser's trackers. Ten seconds is soon
 * enough for a shopper reading the page and costs Django one read of one
 * order, at most 29 more per arrival; five minutes covers the few the text
 * promises, and a reload past them starts again (the arrival is kept).
 */
const PAYMENT_POLL_MS = 2000
const PAYMENT_POLLS = { viva: 15, stripe: 5 } as const
const PAYMENT_SLOW_POLL_MS = 10_000
const PAYMENT_WAIT_MS = 5 * 60_000
/** Payment statuses the page stops asking on, paid or not. */
const SETTLED_PAYMENT_STATUSES = ['completed', 'failed', 'canceled', 'refunded']

export async function useCheckoutSuccess({ guideCount }: CheckoutSuccessOptions) {
  const { t, locale } = useI18n({ useScope: 'global' })
  // Every store and composable is read, and every hook registered, before
  // the first await: after one, the server has lost the injection context
  // Pinia needs, and a hook has no component instance to belong to.
  const blogEnabled = useStoreFeature('blog')
  const customerAccounts = useStoreFeature('customerAccounts')
  const { loggedIn } = useUserSession()
  const arrival = readCheckoutArrival()
  if (!arrival) {
    throw createError({ status: 404, statusText: 'Missing order UUID', fatal: true })
  }
  const orderUUID: string = arrival.orderUuid

  const sessionId = computed(() => arrival.sessionId)
  const vivaOrderCode = computed(() => arrival.vivaOrderCode)
  const fromViva = computed(() => !!vivaOrderCode.value)
  // Offline pay-ways (COD) navigate here with ``placed`` — there is no
  // provider redirect param to key on, but the purchase pixels (Meta +
  // GA4) and the cart cleanup still need the "arrived via a real
  // checkout" signal. Unlike the online params it must NOT trigger the
  // payment-status polling below: a COD order is legitimately unpaid.
  const placedOffline = computed(() => arrival.placed === true)
  const fromCheckout = computed(
    () => !!sessionId.value || fromViva.value || placedOffline.value,
  )
  const sessionVerified = ref(false)
  const verifyingSession = ref(false)
  const isActive = ref(true)

  const { cleanCartState } = useCartStore()
  // The pay ways' notes come from the store's list (one entry with the
  // footer's), the text is Django's rich text.
  const { data: storePayWays } = useStorePayWays()
  const { sanitize } = useHtmlContent()

  const orderRequest = useApi<RetrieveOrderByUuidResponse>(
    `/api/orders/uuid/${orderUUID}`,
    {
      key: `order${orderUUID}`,
      method: 'GET',
      headers: useRequestHeaders(),
      query: {
        languageCode: locale,
      },
    },
  )
  const { data: order, error } = orderRequest

  const orderNumber = computed(() => order.value?.id)
  const orderItems = computed(() => order.value?.items || [])

  const paymentStatus = computed(() => order.value?.paymentStatus || '')
  const isPaid = computed(() => Boolean(order.value && isOrderPaid(order.value)))

  // The carrier collects this order's money on delivery — courier
  // cash-on-delivery, or a card at a BoxNow locker terminal.
  //
  // Not `!isOnlinePayment`: that is also true of bank transfer, where the
  // shopper owes us directly and "you'll pay on delivery" would be wrong.
  // The distinction is computed on the server from the pay-way's
  // settlement, so the storefront holds no rule of its own.
  const isCollectedOnDelivery = computed(
    () => order.value?.isCollectedOnDelivery || false,
  )

  // The shopper's chosen method, resolved through the same
  // `payment_methods.*` map the checkout list uses. NOT
  // `order.paymentMethod` — that is the gateway code a payment handler
  // writes (`acs_cod`, `viva_wallet`), so this line read "acs_cod" to
  // real customers, and stayed blank on a COD order until the courier
  // remitted days later.
  const { getPaymentMethodName } = usePaymentMethod()

  const paymentMethodLabel = computed(() =>
    order.value?.payWayKey ? getPaymentMethodName(order.value.payWayKey) : '',
  )

  const amountDue = computed(() => order.value?.amountDue || 0)

  // The store's note after an order placed with this pay way
  // (`PayWay.confirmationNote`), the one both confirmation emails print
  // for every payment method, in the page's language. A note the editor
  // emptied prints nothing, as in the emails (`hasVisibleContent`, the
  // rule of Django's `has_visible_content`).
  const confirmationNote = computed(() => {
    const payWay = storePayWays.value?.results.find(row => row.id === order.value?.payWay)
    const note = extractTranslated(payWay, 'confirmationNote', locale.value)
    return hasVisibleContent(note) ? sanitize(note, payWay?.embeddedVideos ?? []) : ''
  })

  // Whether the page offers a new payment link (`OrderPayNow`, which also
  // asks Django whether the order takes one). A shopper back from the
  // provider's page paid there as far as the page knows, and until the
  // provider confirms it a second link could charge them twice; the order's
  // own link (the payment-failed email's, an older one) offers it, and so
  // does a return the provider answered as failed.
  const offersPayment = computed(() =>
    !verifyingSession.value
    && (!fromCheckout.value || paymentStatus.value === zPaymentStatusEnum.enum.FAILED),
  )
  const shippingPrice = computed(() => order.value?.shippingPrice || 0)

  // Only fetch + show the store's guides when the tenant has the blog
  // feature enabled — a blog-disabled store must not fire the blog API or
  // render them on its success page.
  // useLazyAsyncData still executes during SSR (`lazy` only defers on
  // client navigation), so this needs the request-bound fetch: a bare
  // $fetch loses the tenant host and 404s, silently emptying the guides.
  const requestFetch = useRequestApi()
  const { data: recommendedPosts } = useLazyAsyncData(
    `success-recommended-posts:${locale.value}`,
    () => blogEnabled.value
      ? requestFetch('/api/blog/posts', {
          query: {
            languageCode: locale.value,
            paginationType: 'pageNumber',
            pageSize: guideCount,
            ordering: '-featured,-publishedAt',
          },
        })
      : Promise.resolve(null),
    { default: () => null },
  )
  const recommendedPostsList = computed(() =>
    blogEnabled.value ? (recommendedPosts.value?.results ?? []) : [],
  )

  /** The wait before the next read of the order; leaving the page ends it. */
  let pendingWait: { timer: ReturnType<typeof setTimeout>, end: () => void } | null = null

  onBeforeUnmount(() => {
    isActive.value = false
    if (pendingWait) {
      clearTimeout(pendingWait.timer)
      pendingWait.end()
    }
  })

  // An order that no longer waits for its payment (paid, closed) is no
  // longer one for the cart to point at (`useAwaitingPaymentOrder`).
  watch(order, (value) => {
    if (value && !value.paymentHoldExpiresAt) {
      forgetAwaitingPaymentOrder(value.uuid)
    }
  }, { immediate: true })

  /**
   * Reads the order again, with `$api`, not `refresh()`: a failed refetch
   * resets `useApi`'s data to its empty default, which blanked the whole
   * confirmation. A failed read keeps the last answer on screen and says so
   * (`false`).
   */
  async function reloadOrder(): Promise<boolean> {
    try {
      order.value = await $api<RetrieveOrderByUuidResponse>(`/api/orders/uuid/${orderUUID}`, {
        method: 'GET',
        query: { languageCode: locale.value },
      })
      return true
    }
    catch (err) {
      log.warn({ action: 'checkout:reloadOrder', error: err })
      return false
    }
  }

  // The purchase events. The success page is the canonical browser-side
  // firing point for Purchase. Every tracker runs on its own: each loads
  // only under its own consent category (GA4 and Google Ads under
  // analytics or ad storage, Meta, TikTok and OpenAI under ad storage;
  // ``setups.ts``), so a shopper who allowed analytics and declined ads is
  // still counted by GA4 and Google Ads. Only the Meta pixel's Purchase
  // needs the event_id the Django side stored on
  // ``order.metaEventIds.purchase`` at order creation (it exists only with
  // ad consent), so Meta dedups it against the server-side Conversions API
  // event for the same order. ``onMounted`` ensures we never fire during
  // prerender / SSR. The watcher is keyed on ``orderNumber`` and the payment
  // to handle the live re-fetch flow (the provider's webhook marks an online
  // order paid, seen by the poll below), which is when an online purchase is
  // reported; the events must NOT fire twice for the same order, so a guard
  // ref tracks whether we already sent them.
  const metaPixel = useMetaPixel()
  const tiktokPixel = useTikTokPixel()
  const openaiPixel = useOpenAIPixel()
  const ga4 = useGA4()
  const clarity = useClarity()
  const googleAds = useGoogleAds()
  const purchaseEventFired = ref(false)
  function tryFirePurchaseEvent() {
    if (!order.value || purchaseEventFired.value || isPurchaseReported(orderUUID)) return
    // Purchase is only meaningful when the customer landed here via a
    // real checkout flow (not a revisit of an older link to the order).
    // Gate on ``fromCheckout`` so direct revisits don't
    // re-fire the event.
    if (!fromCheckout.value) return
    // And only on a sale: an order placed offline (cash on delivery) when it
    // is placed, an online payment once the provider confirmed it (``isOrderPaid``,
    // which the poll below refreshes and the watcher re-checks). That is the
    // moment Django's server-side purchase reports it (``ga4_mp/signals.py``:
    // ``order_created`` for an order placed offline, ``order_paid`` for one
    // paid online), so both sides count the same sales, and a payment that
    // fails is counted by no tracker.
    if (!placedOffline.value && !isPaid.value) return
    // Without an event_id the dedup pair is broken, so the Meta pixel's
    // Purchase waits on it: better to skip that browser leg than
    // double-count. The other trackers have no such pair.
    const metaEventId = order.value.metaEventIds?.purchase

    try {
      // ``order.currency`` is a SerializerMethodField that walks the
      // order's djmoney fields (paid_amount → total_price_items →
      // shipping_price) and returns an ISO 4217 code. Defaulting to
      // 'EUR' here is just paranoia — the field is always populated
      // server-side per the project's monetary defaults.
      const currency = order.value.currency ?? 'EUR'
      const value = Number(amountDue.value ?? 0)
      const transactionId = String(order.value.id)

      if (metaEventId) {
        metaPixel.trackPurchase(
          {
            currency,
            value,
            orderId: transactionId,
            contentType: 'product',
            contentIds: orderItems.value
              .map(item => item.product?.id)
              .filter(
                (id): id is number => typeof id === 'number',
              )
              .map(id => String(id)),
            contents: orderItems.value.map(item => ({
              id: String(item.product?.id ?? ''),
              quantity: Number(item.quantity ?? 0),
              itemPrice: Number(item.price ?? 0),
            })),
            numItems: orderItems.value.reduce(
              (acc, item) => acc + Number(item.quantity ?? 0),
              0,
            ),
          },
          { eventID: metaEventId },
        )
      }

      // TikTok: CompletePayment — TikTok's web purchase event
      // (``Purchase`` is a separate offline/shop event). Browser-only,
      // no server-side Events API leg, so no event_id dedup; the
      // ``purchaseEventFired`` guard + ``fromCheckout`` gate above
      // prevent re-fires.
      // OpenAI calls a completed purchase ``order_created``. The names
      // are NOT interchangeable across providers — TikTok's ``Purchase``
      // is a separate offline event, hence ``CompletePayment`` below,
      // and Meta's is ``Purchase`` again. Each wrapper is named after
      // its own vendor's taxonomy so they cannot be confused.
      openaiPixel.trackOrderCreated({
        currency,
        amount: value,
        contents: orderItems.value
          .filter(item => typeof item.product?.id === 'number')
          .map(item => ({
            id: String(item.product!.id),
            contentType: 'product',
            quantity: Number(item.quantity ?? 0),
          })),
      })

      tiktokPixel.trackCompletePayment({
        currency,
        value,
        orderId: transactionId,
        contentType: 'product',
        contents: orderItems.value.map(item => ({
          contentId: String(item.product?.id ?? ''),
          quantity: Number(item.quantity ?? 0),
          price: Number(item.price ?? 0),
        })),
      })

      // GA4: purchase. ``transaction_id`` is the dedup key for GA4's
      // own server-side dedup; using the order ID here means a Stripe
      // webhook re-poll re-rendering the success page won't double-
      // count even if our local ``purchaseEventFired`` guard somehow
      // misses (e.g. a hard reload).
      //
      // ``customer_type``: Google defines ``new`` as no purchase in the
      // last 540 days and asks to leave it unset when unsure. Django's
      // ``Order.is_first_order`` is a lifetime check (account for
      // signed-in orders, guest-only email for guests), so:
      // - signed-in + ``isFirstOrder === true`` proves no prior order
      //   ever, hence definitely ``'new'``;
      // - signed-in + ``isFirstOrder === false`` has an older order but
      //   no 540-day cutoff, so leave unset;
      // - guest (``order.user == null``) cannot rule out an account or
      //   another email, so leave unset.
      const customerType = order.value.user != null && order.value.isFirstOrder
        ? 'new' as const
        : undefined
      //
      // The figures are Django's (``analyticsPurchase``), the ones the
      // server-side purchase sends: net of VAT and after discounts, VAT in
      // ``tax`` and shipping net, as Google's ``purchase`` reference asks.
      // An order without them (its discounts cannot be split) is reported
      // by neither side.
      const figures = order.value.analyticsPurchase
      if (figures) {
        ga4.trackPurchase({
          transaction_id: transactionId,
          currency: figures.currency,
          value: figures.value,
          tax: figures.tax,
          shipping: figures.shipping,
          coupon: order.value.appliedCouponCodes?.length
            ? order.value.appliedCouponCodes.join(',')
            : undefined,
          ...(customerType ? { customer_type: customerType } : {}),
          items: purchaseGa4Items(figures, orderItems.value, locale.value),
        })
      }
      // Google Ads: the purchase conversion, with the real order value and
      // the order id as transaction_id (Google dedups on it across legs).
      // new_customer is the API's Order.isFirstOrder — computed, as Google
      // asks, not hardcoded.
      googleAds.trackPurchase({
        currency,
        value,
        transactionId,
        newCustomer: order.value.isFirstOrder,
      })
      // Clarity: the purchase, so recordings of shoppers who bought can be
      // filtered. No figures: it is a marker on the recording, not a conversion.
      clarity.trackPurchase()
      purchaseEventFired.value = true
      markPurchaseReported(orderUUID)
    }
    catch (pixelErr) {
      log.warn(
        'success:pixelPurchase',
        String((pixelErr as Error)?.message ?? pixelErr),
      )
    }
  }

  const checkoutErrorFired = ref(false)
  function tryFireCheckoutError() {
    if (import.meta.server || checkoutErrorFired.value) return
    if (!fromCheckout.value || paymentStatus.value !== zPaymentStatusEnum.enum.FAILED) return
    try {
      ga4.trackCheckoutError({
        error_code: paymentStatus.value,
        step: 'payment_return',
      })
      checkoutErrorFired.value = true
    }
    catch (pixelErr) {
      log.warn(
        'success:ga4CheckoutError',
        String((pixelErr as Error)?.message ?? pixelErr),
      )
    }
  }

  watch(
    () => [orderNumber.value, isPaid.value, paymentStatus.value],
    () => {
      if (import.meta.server) return
      tryFirePurchaseEvent()
      tryFireCheckoutError()
    },
  )

  onMounted(() => {
    tryFirePurchaseEvent()
    tryFireCheckoutError()
  })

  // Poll order status when coming from a payment provider.
  // Viva Wallet webhooks can be delayed, so poll more aggressively.
  onMounted(async () => {
    // Clear client-side cart state on arrival at the success page.
    // For Viva Wallet the checkout page is unloaded before onPaymentSuccess fires
    // (window.location.href redirect), so the Pinia cart store still holds stale
    // data. Calling cleanCartState() here ensures the cart badge resets regardless
    // of the payment method used. It also clears the server-side cart session,
    // and for Viva this is the only place that happens: order creation does not
    // clear it, and the checkout page left for Viva's before it could.
    //
    // Guard it to run at most ONCE per order: a provider's return
    // address stays in the history and writes the arrival again, so without
    // this a shopper who completes this order, builds a NEW cart, then
    // reopens the success URL would have that unrelated cart's session
    // wiped. Keyed on the order UUID and persisted in localStorage so the
    // one-shot holds across tabs/reloads. An order an account holds now
    // (`signInRequired`) is cleared here too: the tab placed it, and its
    // cart is still the guest's one the order spent, not the account's the
    // sign-in brings.
    if (fromCheckout.value) {
      const cleanedKey = `checkout_cleaned_${orderUUID}`
      if (!localStorage.getItem(cleanedKey)) {
        localStorage.setItem(cleanedKey, '1')
        cleanCartState().catch(err => log.error({ action: 'success:cleanCartState', error: err }))
      }
    }

    if (!fromCheckout.value || !order.value) return

    if (isPaid.value || placedOffline.value) {
      // Paid already, or a COD order that will stay unpaid until the
      // courier remits — either way there is no session to poll.
      sessionVerified.value = true
      return
    }

    verifyingSession.value = true
    const waitUntil = performance.now() + PAYMENT_WAIT_MS
    /**
     * Waits `ms`, then reads the order again, and says whether to go on
     * asking: not once the page is left or the payment is settled. A missed
     * read keeps the last answer on screen and the next one tries again.
     */
    const askAgainAfter = async (ms: number) => {
      await new Promise<void>((end) => {
        pendingWait = { timer: setTimeout(end, ms), end }
      })
      pendingWait = null
      if (!isActive.value) return false
      if (!await reloadOrder()) return true
      const status = order.value?.paymentStatus?.toLowerCase() || ''
      return !isPaid.value && !SETTLED_PAYMENT_STATUSES.includes(status)
    }

    let waiting = true
    const polls = fromViva.value ? PAYMENT_POLLS.viva : PAYMENT_POLLS.stripe
    for (let i = 0; waiting && isActive.value && i < polls; i++) {
      waiting = await askAgainAfter(PAYMENT_POLL_MS)
    }
    sessionVerified.value = true
    verifyingSession.value = false

    while (waiting && isActive.value && performance.now() + PAYMENT_SLOW_POLL_MS <= waitUntil) {
      waiting = await askAgainAfter(PAYMENT_SLOW_POLL_MS)
    }
  })

  await orderRequest

  // An account's order asked for signed out: the account that verified the
  // order's address holds it now, and signing in opens it. Only where the
  // store has accounts to sign in to, and never for a signed-in shopper,
  // whom the sign-in page would turn away.
  const signInRequired = !loggedIn.value && customerAccounts.value
    && error.value?.statusCode === 403 && apiErrorBodyOf(error.value)?.code === 'order_access_denied'

  // A signed-out buyer of a guest order may save their details in an
  // account; a signed-in shopper is offered nothing new.
  const offersAccount = computed(() => !loggedIn.value && customerAccounts.value && Boolean(order.value))

  const stillChecking = !order.value && Boolean(error.value) && !wasRefused(error.value)

  // Fatal: this runs in the browser, where a non-fatal error leaves the page
  // empty instead of showing the error page. A guest's link past its time
  // (`GUEST_ORDER_ACCESS_DAYS`, 403 `guest_order_requires_uuid`) ends here
  // too.
  if (!signInRequired && !stillChecking && (!order.value || error.value)) {
    throw createError({
      status: 404,
      message: t('error.page.not.found'),
      fatal: true,
    })
  }

  return {
    orderUUID,
    order,
    orderNumber,
    orderItems,
    paymentStatus,
    isPaid,
    isCollectedOnDelivery,
    paymentMethodLabel,
    amountDue,
    shippingPrice,
    fromCheckout,
    sessionVerified,
    verifyingSession,
    offersPayment,
    reloadOrder,
    recommendedPostsList,
    signInRequired,
    stillChecking,
    offersAccount,
    confirmationNote,
  }
}
