export function useCheckoutSubmit({ formState, selectedPayWay, payWays, selectedCountry, refetchShippingOptions, shippingOverWeight, onOrderCreated }: {
  /** The reactive form of ``useCheckoutForm``. */
  formState: CheckoutFormState
  selectedPayWay: Ref<PayWay | null>
  payWays: Ref<Pagination<PayWay> | null | undefined>
  /** The ``Country`` row matching ``formState.country`` — drives phone normalization. */
  selectedCountry: Ref<Country | undefined>
  /** Resolves whether the selected method still has a live price. */
  refetchShippingOptions?: () => Promise<boolean>
  /** Set when the cart is over every offered method's weight cap. */
  shippingOverWeight?: Ref<ShippingOverWeight | null>
  /**
   * What follows the order once Django has created it, started before the
   * shopper moves on and never waited for: the newsletter request the
   * checkout's box asked for (`useNewsletterOptIn`'s `subscribeIfAsked`),
   * whose answer must not hold up the order's confirmation. It must never
   * reject: the order is placed, and nothing after it may report it as failed.
   */
  onOrderCreated: (order: OrderDetail) => Promise<void>
}) {
  const { fetch } = useUserSession()
  const localePath = useLocalePath()
  const { $i18n } = useNuxtApp()
  const t = $i18n.t.bind($i18n)
  const n = $i18n.n.bind($i18n)
  const toast = useToast()

  const cartStore = useCartStore()
  const { cart } = storeToRefs(cartStore)
  const tenantStore = useTenantStore()
  const checkoutReminder = useCheckoutReminderStore()

  // Django forgets a guest's checkout reminder with the order it becomes,
  // so the tick goes too; what else follows the order is the page's. The cart
  // of an order still to be paid online stays, and a request on its way may
  // reach it yet.
  function afterOrderCreated(order: OrderDetail) {
    if (awaitsOnlinePayment.value) void checkoutReminder.resetOnceSettled()
    else checkoutReminder.reset()
    void onOrderCreated(order)
  }

  const { reserveStock, releaseReservations } = useCheckout()
  // The terms of use and the privacy policy the notice beside the order
  // button links: the order names the version of each it was placed under.
  const legalTexts = useCheckoutLegalTexts()
  const orderAttribution = useOrderAttribution()
  const googleAdsClickId = useGoogleAdsClickId()

  // State management
  const currentStep = ref(0)
  const createdOrder = ref<OrderDetail | null>(null)

  // The checkout stays open, until there is an order, only for a cart it takes,
  // as it opened for one (`middleware/checkout-admission.ts`): whichever read
  // finds that another tab emptied it, or that a line would be refused, the cart
  // page says what is wrong. The server has judged it at the door.
  const stillOnPage = useStillOnPage()
  if (import.meta.client) {
    watch(() => createdOrder.value === null && !cartStore.canCheckOut, async (refused) => {
      if (refused && stillOnPage()) await navigateTo(localePath('cart'))
    }, { immediate: true })
  }
  // An order placed to be paid on the provider's page is remembered in this
  // browser: Django keeps the cart until it is paid, and a shopper who comes
  // back without paying is shown the order on the cart and the checkout
  // (`useAwaitingPaymentOrder`) rather than ordering the same items again.
  watch(createdOrder, (order) => {
    if (order?.paymentHoldExpiresAt && offersPaymentLink(order)) {
      rememberAwaitingPaymentOrder(order.uuid, order.paymentHoldExpiresAt)
    }
  })
  const isSubmitting = ref(false)
  const reservationIds = ref<number[]>([])
  const retryCount = ref(0)
  // Set when the retry timer re-enters onSubmit, so a fresh user-initiated
  // submit resets the retry counter but an automatic retry keeps it.
  const isRetryReentry = ref(false)
  const MAX_RETRIES = 3
  const retryTimeoutId = ref<ReturnType<typeof setTimeout> | null>(null)
  // The shopper has left the checkout: no retry of an attempt runs after it.
  let checkoutLeft = false
  // The idempotency key of the current checkout attempt, with the
  // fingerprint of the inputs it was minted for (`orderFingerprint`).
  // Django replays the first outcome for a repeated key, so every submit
  // of the same attempt (double click, retry after a dropped connection)
  // carries the same key and can never create a second order. It is
  // replaced when the order inputs or the cart change, and dropped once
  // the outcome is final: the order was placed, or Django rejected it
  // (it caches a 4xx under the key too, so a repeat would replay the
  // rejection).
  const orderAttempt = ref<{ key: string, fingerprint: string } | null>(null)
  // Loaded again, the page would forget the attempt's key and the order it
  // waits to be paid, and the next press would place a second one.
  usePageHold().holdWhile(() => isSubmitting.value || orderAttempt.value !== null || createdOrder.value !== null)
  // Django's field errors by step, each handed to that step's ``UForm``
  // (``setErrors``) when a rejected order sends the shopper back there.
  const stepErrors = ref<StepFieldErrors>({})
  // The quote the submit in progress places its order at: the total and
  // the cart the shopper was shown (`onSubmit`, step 2b).
  let accepted: AcceptedQuote | null = null
  // The quote the shopper's click accepted, carried into the automatic
  // retry of an expired stock hold: the retry may only place the order
  // at it, never at a quote reached since without a click.
  let retryAccepted: AcceptedQuote | null = null
  // The version of each legal text the submit in progress places its order
  // under, and the language they were read in, which the order is placed in
  // (`onSubmit`, step 0).
  let acceptedLegal: { language: string, documents: ShownLegalDocumentRequest[] } | null = null

  // Meta Pixel event_ids for browser↔server deduplication. Minted at
  // the moment the customer enters checkout (InitiateCheckout) and
  // persists across step navigation; submitted to Django in the
  // order body so the server-leg uses the same id and Meta dedups.
  // GA4 mirrors the same lifecycle but doesn't dedup against a
  // server leg — separate analytics ecosystem.
  const metaPixel = useMetaPixel()
  const tiktokPixel = useTikTokPixel()
  const openaiPixel = useOpenAIPixel()
  const ga4 = useGA4()
  const googleAds = useGoogleAds()
  const { getPaymentMethodName } = usePaymentMethod()
  // The one consent rule the GA4 context and the Google Ads click follow too.
  const adStorageConsent = useStorageConsent('ad_storage')
  let shippingInfoTracked = false
  let paymentInfoTracked = false
  const metaEventIds = reactive<{
    initiateCheckout?: string
    addPaymentInfo?: string
    purchase?: string
  }>({})

  /**
   * Build the ``meta`` payload forwarded to Django at order creation.
   * Returns ``null`` when consent isn't granted so we don't leak
   * dedup ids server-side for customers who refused marketing
   * cookies. The Nuxt server proxy (``server/api/orders/index.post.ts``)
   * enriches this with fbp/fbc + UA + IP before forwarding.
   */
  const buildMetaPayload = () => {
    if (!adStorageConsent.value) return null
    // Fresh Purchase id every submit so retries don't dedup against
    // a previous (failed) attempt. The InitiateCheckout id is
    // sticky for the lifetime of the checkout page.
    const purchaseId = metaPixel.newEventId()
    metaEventIds.purchase = purchaseId
    return {
      consent: { ads: true },
      event_ids: {
        ...(metaEventIds.initiateCheckout
          ? { initiate_checkout: metaEventIds.initiateCheckout }
          : {}),
        ...(metaEventIds.addPaymentInfo
          ? { add_payment_info: metaEventIds.addPaymentInfo }
          : {}),
        purchase: purchaseId,
      },
    }
  }

  // Loyalty discount state
  const loyaltyDiscount = ref<{ amount: number, currency: string, points: number } | null>(null)

  // Gift cards the shopper wants to redeem. The widget validates each
  // code via /api/giftcard/check for display; what they settle is the
  // quote's (`giftCardAmount`), and Django re-validates the codes under
  // row locks at order creation.
  const giftCards = ref<AppliedGiftCard[]>([])

  // A failure that stops the checkout stays on the page until the shopper
  // acts again: a toast times out, and a shopper who looked away would not
  // know why «Pay» did nothing (`<CheckoutSubmitError>` on the checkout page).
  const CHECKOUT_STEP_NAMES: Record<CheckoutStep, string> = {
    [CHECKOUT_STEP.details]: 'details',
    [CHECKOUT_STEP.delivery]: 'delivery',
    [CHECKOUT_STEP.payment]: 'payment',
  }
  // Clarity's `checkout_step` tag follows the step the shopper is on, wherever
  // it changes (the buttons, a field error that sends them back, a refused
  // delivery), and is set again once analytics are allowed after the page
  // opened.
  const clarity = useClarity()
  watch(
    [currentStep, clarity.canTrack],
    ([step]) => clarity.setCheckoutStep(CHECKOUT_STEP_NAMES[step as CheckoutStep]),
    { immediate: true },
  )
  const trackCheckoutFailure = (code: string | undefined) => {
    try {
      ga4.trackCheckoutError({
        error_code: code || 'unknown',
        step: CHECKOUT_STEP_NAMES[currentStep.value as CheckoutStep] ?? 'payment',
      })
    }
    catch (pixelErr) {
      log.warn(
        'checkout:ga4CheckoutError',
        String((pixelErr as Error)?.message ?? pixelErr),
      )
    }
  }
  const submitError = ref<CheckoutFailure | null>(null)
  const failCheckout = (failure: { title: string, description?: string, code?: string, requestId?: string, paymentInProgress?: CheckoutFailure['paymentInProgress'] }) => {
    submitError.value = {
      title: failure.title,
      description: failure.description ?? '',
      code: failure.code,
      requestId: failure.requestId,
      fieldErrors: [],
      serverFault: false,
      paymentInProgress: failure.paymentInProgress,
    }
    trackCheckoutFailure(failure.code)
  }
  const failCheckoutWith = (error: unknown, options: DescribeApiErrorOptions) => {
    const described = describeApiError(error, options)
    submitError.value = described
    trackCheckoutFailure(described.code)
  }

  // An earlier order of the cart may already be paid: no order goes out
  // before the time Django gave, from the alert's retry or the order button.
  const { remaining: retryWait, start: startRetryWait } = useWaitCountdown()

  // Stock error state
  const stockError = ref<{
    show: boolean
    failedItems: FailedStockItem[]
  } | null>(null)

  // Computed
  const isStripePayment = computed(() => {
    return selectedPayWay.value?.providerCode === zPaymentProviderEnum.enum.stripe
  })

  const isVivaWalletPayment = computed(() => {
    return selectedPayWay.value?.providerCode === zPaymentProviderEnum.enum.viva_wallet
  })

  const isOnlinePayment = computed(() => {
    return selectedPayWay.value?.settlement === zSettlementEnum.enum.online
  })

  // The provider's payment step is for an order placed to be paid there.
  // An order the deductions (gift cards, a promotion, points) cover whole
  // comes back paid: Django refuses it a payment session
  // (`order_not_payable`), and the flow goes on to the success page.
  const awaitsOnlinePayment = computed(() => {
    const order = createdOrder.value
    return order !== null && isOnlinePayment.value && !isOrderPaid(order)
  })

  // A home delivery needs a region where its country has them.
  const regionMissing = () => formState.shippingMethod === 'home_delivery'
    && Boolean(selectedCountry.value?.hasRegions) && !formState.region

  /** Back to the delivery step, which asks for the region again, and says why. */
  const askForRegionAgain = () => {
    stepErrors.value = {
      ...stepErrors.value,
      [CHECKOUT_STEP.delivery]: [{ name: 'region', message: t('validation.required') }],
    }
    currentStep.value = CHECKOUT_STEP.delivery
    toast.add({
      id: 'checkout:region',
      title: t('saved_address_invalid_title'),
      description: t('saved_address_invalid_description'),
      color: 'warning',
    })
  }

  // The delivery step accepted a region, and a region list read again after
  // it (its retry) no longer holds it, so the form dropped it.
  watch(() => formState.region, (region, previous) => {
    if (previous && !region && currentStep.value > CHECKOUT_STEP.delivery && !createdOrder.value && regionMissing()) {
      askForRegionAgain()
    }
  })

  // Functions
  const handleOrderError = (response: RefusedResponse) => {
    const errorData = response._data

    log.info({
      tag: 'checkout',
      message: 'handleOrderError response',
      status: response.status,
      errors: errorData,
    })
    // When the upstream returns a non-JSON 5xx (gateway crash, Cloudflare
    // error page, etc.) ``errorData`` is undefined and the structured
    // branches below all miss — the user sees the generic toast and
    // ops has no signal in the logs. Capture the raw response shape so
    // a real outage is grep-able.
    if (!errorData && response.status && response.status >= 500) {
      log.error({
        action: 'checkout:orderError:nonJson5xx',
        status: response.status,
        statusText: response.statusText,
        contentType: response.headers?.get('content-type'),
      })
    }
    const errorInfo = response.status === 504 ? orderStillPlaced(t) : classifyOrderError(errorData, t, n)
    // The only retryable error is an expired hold: drop the dead
    // reservation ids so the retry re-reserves stock.
    if (errorInfo.shouldRetry) reservationIds.value = []
    // Django refused the order for a total or a cart that changed: show
    // the cart's lines at their prices now and the quote the shopper's
    // next submit accepts.
    // Or for a line it no longer takes: the cart, read again, says which.
    if (errorInfo.quoteChanged || errorInfo.cartRefused) void reloadCartAndQuote()
    // Django refused the order for a legal text no longer in force: the
    // notice links it, read again, and the next submit sends that version.
    if (errorInfo.legalDocumentsChanged) void legalTexts.refusedAsChanged(errorInfo.legalDocumentsChanged)
    // Django has no text of one in the order's language: the next submit
    // reads it again rather than send the version held for the same refusal.
    if (errorInfo.legalDocumentsUnavailable) legalTexts.refusedAsUnavailable(errorInfo.legalDocumentsUnavailable)
    // A refused pickup point cannot take the order: it is dropped, and the
    // message under the picker asks for another.
    if (errorInfo.pickupPointRefused) clearPickupPoint(formState, formState.shippingMethod)
    // Points that cannot be redeemed (spent in another tab, a tier that
    // changed): drop the local redemption so the next attempt prices without it.
    if (errorInfo.loyaltyRefused) loyaltyDiscount.value = null
    // Fields a step shows: go back to the first of those steps and show
    // each message under its own input, not only in the alert.
    const firstErrorStep = Math.min(...Object.keys(errorInfo.stepErrors).map(Number))
    if (Number.isFinite(firstErrorStep)) {
      stepErrors.value = errorInfo.stepErrors
      currentStep.value = firstErrorStep
    }
    // What the shopper quotes to support: the refusal's stable code and
    // the request's id (`describeApiError` reads both).
    const { code, requestId } = describeApiError({ status: response.status, data: errorData, response }, {})
    const paymentInProgress = errorInfo.paymentInProgress
      ? { retryAfterSeconds: retryAfterSeconds(response.headers?.get('retry-after')) }
      : undefined
    if (paymentInProgress) startRetryWait(paymentInProgress.retryAfterSeconds)
    return { ...errorInfo, code, requestId, paymentInProgress }
  }

  /**
   * The order body, built without a wait: the pay way that chose the flow,
   * the form and the shopper's consent are all read at this one moment
   * (`onSubmit` reads the GA4 ids before it picks the flow). With it, the
   * language it is placed in: the one its legal texts were read in.
   */
  const buildOrderValues = (ga4Context: Ga4ContextRequest | null) => {
    if (!formState.payWayId || !accepted || !acceptedLegal) {
      failCheckout({ title: t('form.submit.error.general') })
      return
    }
    // Dropped after the delivery step, while this submit was on its way or
    // behind the payment page it came back from.
    if (regionMissing()) {
      askForRegionAgain()
      return
    }

    const metaPayload = buildMetaPayload()
    const googleAdsContext = googleAdsClickId.getContext() ?? null
    // Where this tab's visit came from, captured on landing by
    // ``plugins/attribution.client.ts``; Django classifies the source.
    const attribution = orderAttribution.read()

    return {
      body: placeOrderAt({
        ...buildOrderCreateBody(formState, {
          selectedCountry: selectedCountry.value,
          loyaltyDiscount: loyaltyDiscount.value,
          giftCards: giftCards.value,
          meta: metaPayload,
          ga4: ga4Context,
          googleAds: googleAdsContext,
          attribution,
        }),
        payWayId: formState.payWayId,
      }, accepted, acceptedLegal.documents),
      language: acceptedLegal.language,
    }
  }

  /**
   * Fire-and-forget persistence of the checkout address to the signed-in
   * user's address book when they opted in via the "Save this address"
   * checkbox. Errors are swallowed intentionally: a failed save must
   * never block a successful purchase. The surfaced toast is friendly
   * rather than alarming so the user knows the order went through even
   * if the bonus bookkeeping didn't.
   */
  const maybeSaveDeliveryAddress = () => {
    // The address book holds addresses delivered to: a pickup order
    // has none of the shopper's.
    if (!formState.saveAddress || formState.shippingMethod !== 'home_delivery') return
    const title = (formState.addressTitle ?? '').trim()
    if (!title) return

    const body = {
      title,
      firstName: formState.firstName,
      lastName: formState.lastName,
      phone: normalizePhone(formState.phone, selectedCountry.value),
      ...deliveryStreetOf(formState),
      city: formState.city,
      zipcode: normalizePostcode(formState.zipcode),
      country: formState.country,
      // None for a country without regions: an empty one is refused.
      region: formState.region || null,
    }

    $api('/api/user/addresses', {
      method: 'POST',
      headers: useRequestHeaders(),
      body,
    })
      .then(() => {
        toast.add({
          title: t('form.submit.address_saved_title'),
          description: t('form.submit.address_saved_description'),
          color: 'success',
          icon: 'i-heroicons-bookmark',
        })
      })
      .catch((error) => {
        log.warn({ tag: 'checkout', message: 'save address failed', error })
        toast.add({
          title: t('form.submit.address_save_failed_title'),
          description: t('form.submit.address_save_failed_description'),
          color: 'warning',
          icon: 'i-heroicons-exclamation-triangle',
        })
      })
  }

  const handleRetryableError = (errorInfo: { title: string, description?: string, shouldRetry: boolean, code?: string, requestId?: string, paymentInProgress?: CheckoutFailure['paymentInProgress'] }) => {
    if (errorInfo.shouldRetry) {
      // A retry reserves stock and orders again, which only a shopper still
      // on the checkout asked for.
      if (checkoutLeft) return
      if (retryCount.value >= MAX_RETRIES) {
        failCheckout({
          title: t('form.submit.error.general'),
          description: t('form.submit.error.max_retries'),
          code: errorInfo.code,
          requestId: errorInfo.requestId,
        })
        return
      }
      retryCount.value++
      retryAccepted = accepted
      // Keep isSubmitting true during the retry window to block double-submit,
      // then release it right before re-entering onSubmit — otherwise the
      // re-entrant call hits the `if (isSubmitting.value) return` guard and the
      // checkout deadlocks with the CTA spinning forever.
      isSubmitting.value = true
      retryTimeoutId.value = setTimeout(() => {
        retryTimeoutId.value = null
        isSubmitting.value = false
        isRetryReentry.value = true
        onSubmit()
      }, 500)
    }
    else {
      failCheckout({
        title: errorInfo.title,
        description: errorInfo.description,
        code: errorInfo.code,
        requestId: errorInfo.requestId,
        paymentInProgress: errorInfo.paymentInProgress,
      })
    }
  }

  /**
   * Everything the quoted amount is computed from: the request
   * body (pay way, shipping, destination, email, gift cards, loyalty)
   * and the cart it prices — its lines, total, coupons and promotion.
   */
  const cartPricedFrom = () => ({
    lines: cart.value?.items?.map(item => [item.product.id, item.quantity]) ?? [],
    total: cart.value?.totalPrice ?? null,
    coupons: cart.value?.appliedCouponCodes ?? [],
    promotion: cart.value?.promotionDiscount ?? null,
  })

  /**
   * What an order submit is made of: the order body and the cart it is
   * priced from. Left out: the Meta ``meta`` ids (a fresh Purchase id is
   * minted per submit), the ``expectedTotal``, the
   * ``expectedCartDigest`` and the ``legalDocuments``, which guard the
   * order rather than make it. While an attempt's outcome is unknown (no
   * answer, a 5xx, the same key still in flight) its retry must reuse its
   * key, so Django answers with the order if the first request made one:
   * a quote refreshed meanwhile must not mint a new key and place a second
   * order. A refusal settles the attempt (``rejectionSettlesAttempt``),
   * so a ``total_changed``, ``cart_changed`` or ``legal_document_changed``
   * 409 still sends the revised quote or texts under a new key.
   */
  const orderFingerprint = (orderValues: OrderCreateFromCartRequestWritable) => JSON.stringify({
    order: {
      ...orderValues,
      meta: undefined,
      ga4: undefined,
      googleAds: undefined,
      expectedTotal: undefined,
      expectedCartDigest: undefined,
      legalDocuments: undefined,
    },
    ...cartPricedFrom(),
  })

  /**
   * The idempotency key for this order submit: the current attempt's
   * while its inputs are unchanged, else a fresh one.
   */
  const orderIdempotencyKey = (fingerprint: string) => {
    if (orderAttempt.value?.fingerprint !== fingerprint) {
      orderAttempt.value = { key: crypto.randomUUID(), fingerprint }
    }
    return orderAttempt.value.key
  }

  /** The headers of an order request: the shopper's own and the attempt's key. */
  const orderRequestHeaders = (fingerprint: string) => ({
    ...useRequestHeaders(),
    [IDEMPOTENCY_KEY_HEADER]: orderIdempotencyKey(fingerprint),
  })

  /** Ends the attempt when ``error`` settles it (see ``rejectionSettlesAttempt``). */
  const settleAttemptOnFailure = (error: unknown) => {
    if (rejectionSettlesAttempt(error)) orderAttempt.value = null
  }

  // The cart and its quote being asked again after a quote changed under
  // the shopper (`reloadCartAndQuote`): the order button waits for both.
  const cartReload = shallowRef<Promise<void> | null>(null)
  // The last reload could not read the cart: the page may still show
  // lines the quote is no longer for, so no quote can be accepted until a
  // reload reads it.
  const cartUnread = ref(false)

  /**
   * Asks Django for the cart's lines and the quote again, at once, so the
   * quote is pending from the change on, never showing the old one as
   * current. The page offers no order until BOTH answered
   * (`quotePending`), and a submit meanwhile does nothing (`onSubmit`):
   * the quote names no lines, so a click accepted while only the quote had
   * come back would place an order of lines the page did not show yet.
   * A reload that could not read the cart leaves `cartUnread`, and the
   * next submit reloads instead of ordering.
   */
  const reloadCartAndQuote = (): Promise<void> => {
    const reload = Promise.all([cartStore.refreshCart(), checkoutQuote.refresh()])
      .then(([cartRead]) => {
        cartUnread.value = cartRead === 'failed'
      })
      .finally(() => {
        if (cartReload.value === reload) cartReload.value = null
      })
    cartReload.value = reload
    return reload
  }

  // What checkout charges: Django's quote of the order this form would
  // place, with the choices the shopper has reached (`quoteRequestOf`).
  // The summary and «Pay …» show it; the order sends its `expectedTotal`
  // and `cartDigest`.
  const checkoutQuote = useCheckoutQuote({
    request: () => quoteRequestOf(
      buildOrderCreateBody(formState, {
        selectedCountry: selectedCountry.value,
        loyaltyDiscount: loyaltyDiscount.value,
        giftCards: giftCards.value,
        meta: null,
        ga4: null,
        googleAds: null,
        attribution: null,
      }),
      {
        delivery: currentStep.value >= 1,
        payWay: currentStep.value === 2,
      },
    ),
    cartVersion: () => JSON.stringify(cartPricedFrom()),
  })

  // Django's quote refuses the pickup point the form names (a locker
  // without a compartment of the cart's size, one whose sizes are not
  // known, one gone or in another country): it is dropped, as an order's
  // refusal drops it, so the next quote prices the delivery without it,
  // and the delivery step says why under the picker.
  watch(checkoutQuote.refusalCode, (code) => {
    if (!code || !PICKUP_POINT_REFUSALS.includes(code)) return
    const method = formState.shippingMethod
    const field = PICKUP_FORM_KEYS[method]?.[0]
    if (!field) return
    clearPickupPoint(formState, method)
    stepErrors.value = {
      ...stepErrors.value,
      [CHECKOUT_STEP.delivery]: [{ name: field, message: t(`form.submit.error.${code}`) }],
    }
    if (currentStep.value > CHECKOUT_STEP.delivery) currentStep.value = CHECKOUT_STEP.delivery
  })

  // The offered product is being added, until its quote is back.
  const addingOffer = ref(false)

  // The page's order button waits while the quote is being asked for, the
  // cart and the quote are asked again after a change (`reloadCartAndQuote`)
  // or an offered product is being added.
  const quotePending = computed(() =>
    checkoutQuote.pending.value || cartReload.value !== null || addingOffer.value)

  /**
   * The product the summary offers to add (the quote's `checkoutOffer`).
   * Django prices a cart and does not know the step, so what the order's
   * state rules out is decided here. None once the order exists: it would
   * go to the cart, not the order. None while an attempt's outcome is
   * unknown (no answer, a 5xx): Django may hold that order, and a changed
   * cart gets a new idempotency key, so the retry would place a second
   * order instead of answering with the first.
   */
  const offer = computed(() =>
    createdOrder.value || (orderAttempt.value && !isSubmitting.value)
      ? null
      : checkoutQuote.quote.value?.checkoutOffer ?? null)

  /** The offer cannot be added now: what the page shows, or orders, is about to change. */
  const offerBusy = computed(() => quotePending.value || isSubmitting.value)

  /**
   * Adds one unit of the offered product, on the shopper's press only
   * (Directive 2011/83/EU art. 22), and resolves once its quote is back.
   *
   * No stock is held at this point: holds are taken inside a submit, for the
   * whole cart as Django has it then, and end with it unless it placed the
   * order. An add and a submit never overlap (`offerBusy`; `onSubmit` waits
   * for `addingOffer`), so an order never goes out for a line its holds were
   * not taken for.
   *
   * Rejects when the product did not get into the cart. The cart is read
   * again first, as an answer that was lost may have added it.
   */
  const addOffer = async () => {
    const offered = offer.value
    if (!offered || offerBusy.value) return
    addingOffer.value = true
    try {
      await cartStore.createCartItem(
        { product: offered.product.id, quantity: 1 },
        { offerPrice: offered.offerPrice },
      )
      await checkoutQuote.current()
    }
    catch (error: unknown) {
      await reloadCartAndQuote()
      if (!cartStore.getCartItemByProductId(offered.product.id)) throw error
    }
    finally {
      addingOffer.value = false
    }
  }

  /**
   * Posts the order, in the language its legal texts were read in (Django
   * judges each version in the order's `X-Language`), and answers it, or
   * `null` when Django refused it: the
   * refusal is then classified for the shopper (`handleOrderError`), ends
   * the attempt when it settles it, and is retried when retryable.
   * `onRefused` runs first, for what the caller's flow drops on a refusal.
   * A request that got no answer at all rejects, for the caller's catch.
   *
   * The answer is handled after the `await`, never in ofetch's hooks:
   * ofetch runs `onResponseError` and THEN rejects, so a hook needed a
   * flag to keep the catch from reporting the same failure twice.
   */
  const postOrder = async (
    { body, language }: { body: OrderCreateFromCartRequestWritable, language: string },
    fingerprint: string,
    onRefused?: () => void,
  ): Promise<OrderDetail | null> => {
    try {
      return await $api<OrderDetail>('/api/orders', {
        method: 'POST',
        headers: { ...orderRequestHeaders(fingerprint), 'X-Language': language },
        body,
      })
    }
    catch (error: unknown) {
      const response = refusedResponseOf(error)
      if (!response) throw error
      onRefused?.()
      settleAttemptOnFailure(error)
      handleRetryableError(handleOrderError(response))
      return null
    }
  }

  /**
   * An online pay way (Stripe, Viva Wallet): the order is placed first, then
   * paid on the provider's page (`CheckoutOnlinePaymentView`). An order the
   * deductions (gift cards, a promotion, points) cover whole comes back
   * paid, so there is nothing to pay and it finishes like the offline flow.
   */
  const handleOnlinePaymentFlow = async (ga4Context: Ga4ContextRequest | null) => {
    const placement = buildOrderValues(ga4Context)
    if (!placement) return

    try {
      const order = await postOrder(placement, orderFingerprint(placement.body))
      if (!order) return

      createdOrder.value = order
      maybeSaveDeliveryAddress()
      orderAttempt.value = null
      afterOrderCreated(order)

      if (isOrderPaid(order)) {
        retryCount.value = 0
        // No "order created" toast here — see the offline flow below.
        await letOrderedCartGo(order.uuid)
        await fetch()
        if (order.uuid) {
          writeCheckoutArrival({ orderUuid: order.uuid, placed: true })
          await navigateTo(localePath({ name: 'checkout-success' }))
        }
        return
      }

      toast.add({
        title: t('order_created_payment_required'),
        description: t('complete_payment_to_finish'),
        color: 'info',
      })
    }
    catch (error: unknown) {
      log.error({ action: 'checkout:onlineOrderCreation', error })
      failCheckoutWith(error, { title: t('payment_intent_error'), fallback: t('payment_intent_error_description') })
      // Release any stock reservations held for this checkout attempt
      if (reservationIds.value.length > 0) {
        releaseReservations(reservationIds.value)
          .catch(err => log.error({ action: 'checkout:releaseReservations', error: err }))
        reservationIds.value = []
      }
    }
  }

  const handleOfflinePaymentFlow = async (ga4Context: Ga4ContextRequest | null) => {
    const placement = buildOrderValues(ga4Context)
    if (!placement) return

    try {
      const order = await postOrder(placement, orderFingerprint(placement.body))
      if (!order) return

      createdOrder.value = order
      maybeSaveDeliveryAddress()
      orderAttempt.value = null
      afterOrderCreated(order)

      // Reset retry counter on success
      retryCount.value = 0

      // Deliberately no "order created" toast. Toasts survive the
      // navigation that follows, so this one landed on the success
      // page beside the page's own confirmation AND beside the
      // backend's live notification ("Η παραγγελία #286
      // καταχωρήθηκε", `notify_order_created_live`) — three ways of
      // saying the same thing, reported from production
      // 2026-09-13. The success page is the confirmation surface;
      // the live notification is the durable record for a
      // signed-in shopper. A guest gets no live notification
      // (`order.user_id is None` skips it) but still lands on the
      // success page, which states the outcome in full.
      // Clear the cart, server-side and local, once the order is confirmed.
      await letOrderedCartGo(order.uuid)
      await fetch()
      if (!order.uuid) {
        log.error({ action: 'checkout:offlinePayment', error: 'No order UUID' })
        return
      }
      // ``placed`` marks a real checkout arrival for the success
      // page (purchase pixels + cart cleanup) — offline pay-ways
      // have no provider redirect param (session_id / s) to key on.
      writeCheckoutArrival({ orderUuid: order.uuid, placed: true })
      await navigateTo(localePath({ name: 'checkout-success' }))
    }
    catch (error: unknown) {
      log.error({ action: 'checkout:orderCreation', error })
      // An order request that got no answer: the shopper must hear that the
      // order was not placed, not see the button do nothing.
      settleAttemptOnFailure(error)
      failCheckoutWith(error, { title: t('form.submit.error.general'), fallback: t('error_occurred') })
    }
  }

  const onSubmit = async () => {
    // Capture and clear the re-entry flag first: a fresh (user-initiated)
    // submit resets the retry counter, an automatic retry preserves it.
    const wasRetry = isRetryReentry.value
    isRetryReentry.value = false
    // Cancel any pending retry before checking isSubmitting — this
    // manual submit supersedes the scheduled automatic one. The retry
    // window HOLDS the guard (isSubmitting stays true so a double-click
    // cannot race the timer), and the timer callback is the only thing
    // that releases it — so cancelling the timer without dropping the
    // guard here would strand isSubmitting=true forever: the very
    // deadlock 59355197 fixed, reintroduced through the manual-click
    // door. Caught by the retry-path spec, not by review.
    if (retryTimeoutId.value) {
      clearTimeout(retryTimeoutId.value)
      retryTimeoutId.value = null
      isSubmitting.value = false
    }

    if (isSubmitting.value) return
    // The page says when the order can be sent again; this also stops a
    // submit by keyboard.
    if (retryWait.value > 0) return
    // The cart and its quote are being asked again after a change: the
    // page does not show yet what an order would be made of, so there is
    // nothing to accept (the order button waits on `quotePending`; this
    // also stops a submit by keyboard). What the shopper was told stays.
    // An offered product on its way into the cart is such a change.
    if (cartReload.value || addingOffer.value) return
    // The cart could not be read after the change: say so and ask again;
    // the click after the cart is back may order.
    if (cartUnread.value) {
      failCheckout({
        title: t('form.submit.error.cart_unread'),
        description: t('form.submit.error.cart_unread_description'),
      })
      void reloadCartAndQuote()
      return
    }

    isSubmitting.value = true

    // A new attempt starts clean: the last failure no longer applies. Only
    // past the guard: a duplicate click refused while an order is being
    // placed must not drop what the active submit accepted, which its own
    // automatic retry still needs.
    submitError.value = null
    // The quote the shopper accepts: the one on the page as they clicked,
    // or, for the automatic retry of an expired hold, the one the click
    // that started it accepted.
    const shown = wasRetry
      ? retryAccepted
      : acceptedQuoteOf(checkoutQuote.quote.value)
    accepted = null
    retryAccepted = null
    acceptedLegal = null

    if (!wasRetry) retryCount.value = 0

    log.info({
      tag: 'checkout',
      message: 'submit:started',
      payWayId: formState.payWayId,
      shippingMethod: formState.shippingMethod,
      hasReservations: reservationIds.value.length > 0,
    })

    try {
      // Step 0: the legal texts the order is placed under, in the page's
      // language, read once here: the order is placed in it (`X-Language`),
      // even if the shopper switches language meanwhile. Judged first, as
      // Django judges them, so no stock is held for an order that cannot be
      // placed. A text read again since the shopper was shown it in another
      // version (or in no text in their language) is linked by the notice
      // and accepted by their next submit; one the store has no text of in
      // that language refuses the order, as Django would.
      const language = $i18n.locale.value
      let legal: ShownLegalTexts
      try {
        legal = await legalTexts.versionsFor(language)
      }
      catch (error: unknown) {
        // The texts could not be read: no order without the version of each.
        log.error({ action: 'checkout:legalTextsUnread', error })
        failCheckoutWith(error, {
          title: t('form.submit.error.legal_texts_unread'),
          fallback: t('form.submit.error.legal_texts_unread_description'),
        })
        return
      }
      if (legal.outcome === 'unavailable') {
        log.error({ action: 'checkout:legalTextUnavailable', document: legal.document, locale: language })
        failCheckout({ ...describeLegalTextUnavailable(t), code: 'legal_document_unavailable' })
        return
      }
      if (legal.outcome === 'changed') {
        failCheckout({ ...describeLegalTextsChanged(t), code: 'legal_document_changed' })
        return
      }
      acceptedLegal = { language, documents: legal.documents }

      // Step 1: Reserve stock before order creation (if not already reserved)
      if (!reservationIds.value.length) {
        try {
          const cartId = cart.value?.uuid || cart.value?.id
          if (!cartId) {
            throw new Error('Cart not found')
          }

          const response = await reserveStock(cartId)
          reservationIds.value = response

          // Clear any previous stock errors on success
          stockError.value = null
        }
        catch (error: unknown) {
          // Handle stock reservation errors with structured data
          const e = error && typeof error === 'object' ? error as Record<string, unknown> : null
          if (e?.code === 'insufficient_stock' && Array.isArray(e.failedItems)) {
            stockError.value = {
              show: true,
              failedItems: e.failedItems as FailedStockItem[],
            }
            trackCheckoutFailure(e.code)
            // As after a refused order: the cart, read again, says which line.
            void reloadCartAndQuote()

            // Scroll to top to show the error alert
            if (import.meta.client) {
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }
            return
          }

          // Handle other reservation errors
          failCheckoutWith(error, { title: t('form.submit.error.stock_reservation'), fallback: t('form.submit.error.stock_reservation_description') })
          return
        }
      }

      // Step 2a: Refetch live shipping options so the total reflects
      // the latest server-side cost before order creation. Without a
      // live price for the selected method (the fetch failed, the
      // method is no longer offered, the cart is over its cap or too
      // large for its parcels) the order would be charged a shipping
      // cost the shopper never saw, or refused, so send them back to
      // the shipping step instead.
      if (refetchShippingOptions && !(await refetchShippingOptions())) {
        log.warn({
          tag: 'checkout',
          message: 'submit:shipping-unavailable',
          shippingMethod: formState.shippingMethod,
        })
        // A cart no method can carry is the shopper's to fix (fewer
        // items), not a pricing hiccup to retry — say which it is.
        const overWeight = shippingOverWeight?.value
        failCheckout(overWeight
          ? {
              title: t('form.submit.error.shipping_over_weight'),
              description: t('shipping.method.over_weight_description', overWeight),
            }
          : {
              title: t('form.submit.error.shipping_unavailable'),
              description: t('form.submit.error.shipping_unavailable_description'),
            })
        currentStep.value = 1
        return
      }

      // Step 2b: the order is placed at the quote the shopper was shown,
      // sent as its `expectedTotal` and `cartDigest`. A quote still in
      // flight is waited for; one that differs from the quote on the page
      // when they clicked (a price, an offer, a rate or the cart changed
      // meanwhile, or the refetch above moved the delivery) is shown
      // first, and their next click accepts it.
      const { quote: pricedQuote, error: quoteError } = await checkoutQuote.current()
      const priced = acceptedQuoteOf(pricedQuote)
      if (!pricedQuote || !priced) {
        failCheckoutWith(quoteError, {
          title: t('form.submit.error.total_unavailable'),
          fallback: t('form.submit.error.total_unavailable_description'),
        })
        return
      }
      // No order without a quote the shopper saw and accepted. One the
      // page never showed is shown now (the order button waits while a
      // quote is asked for and has no total to accept, so a click lands
      // here only through a race); a different one is shown as changed:
      // its total, or its cart at the same total. Either way the next
      // click accepts it.
      // A changed one is what the cart is now, so its lines are asked
      // again with it: the page then shows what the next click orders.
      const change = acceptedQuoteChange(priced, shown)
      if (change) {
        failCheckout(shown === null
          ? describeTotalToConfirm(pricedQuote.amountDue, t, n)
          : change === 'cart'
            ? describeCartChange(pricedQuote.amountDue, t, n)
            : describeTotalChange(pricedQuote.amountDue, t, n))
        if (shown !== null) void reloadCartAndQuote()
        return
      }
      accepted = priced

      // The GA4 tag's ids, the last wait before the order: from here to the
      // order body nothing waits, so a pay way picked or consent withdrawn
      // while the tag answered is what the flow and the body both see.
      const ga4Context = await ga4.getClientContext() ?? null

      // Step 2c: Set selected payment way
      payWays.value?.results?.forEach((pw) => {
        if (pw.id === formState.payWay) {
          selectedPayWay.value = pw
        }
      })

      // Step 3: the settlement says whether money is taken here (the
      // same flag the template reads), the provider only picks the path.
      if (!isOnlinePayment.value) {
        trackGa4PaymentInfo()
        await handleOfflinePaymentFlow(ga4Context)
      }
      else if (isStripePayment.value || isVivaWalletPayment.value) {
        trackGa4PaymentInfo()
        await handleOnlinePaymentFlow(ga4Context)
      }
      else {
        log.error({
          tag: 'checkout',
          message: 'submit:online-provider-unsupported',
          providerCode: selectedPayWay.value?.providerCode,
        })
        failCheckout({
          title: t('form.submit.error.general'),
          description: t('error_occurred'),
        })
      }
    }
    catch (error: unknown) {
      const e = error && typeof error === 'object' ? error as Record<string, unknown> : null
      if (e && !('response' in e) && !('data' in e)) {
        log.error({ action: 'checkout:submit', error })
        failCheckoutWith(error, { title: t('form.submit.error.general'), fallback: t('error_occurred') })
      }
    }
    finally {
      // Only reset isSubmitting if no retry is pending (retry keeps it
      // true to block double-submit). When we end up here without an
      // order created AND no retry is queued, release stock reservations
      // so a customer who bounces away after a failed checkout doesn't
      // hold inventory hostage for the full 15-minute TTL.
      if (!retryTimeoutId.value) {
        isSubmitting.value = false
        if (!createdOrder.value && reservationIds.value.length > 0) {
          releaseReservations(reservationIds.value)
            .catch(err => log.error({ action: 'checkout:releaseReservations:onSubmitFail', error: err }))
          reservationIds.value = []
        }
      }
    }
  }

  const onPaymentError = async (failure: DescribedApiError) => {
    failCheckout({
      ...failure,
      title: failure.unanswered ? failure.title : t('payment_failed'),
    })

    // Release reservations on payment failure
    await dropReservations()
  }

  /**
   * Releases the held stock. The ids go whether or not the release is
   * answered: a submit that finds ids holds nothing itself, and these are of
   * the cart as it was. Django replaces a cart's holds with the next ones.
   */
  const dropReservations = async () => {
    const held = reservationIds.value
    if (!held.length) return
    reservationIds.value = []
    try {
      await releaseReservations(held)
    }
    catch (err) {
      log.error({ action: 'checkout:releaseReservations', error: err })
    }
  }

  const backToForm = async () => {
    createdOrder.value = null
    selectedPayWay.value = null
    paymentInfoTracked = false
    // Drop the idempotency key so a resubmit places a fresh order
    // instead of replaying the abandoned one.
    // Release any held reservations and resync the cart. Django clears
    // the cart on PAYMENT for online-payment orders (see
    // Order.awaits_online_payment), so in this flow the cart is still
    // alive server-side — the refresh reconciles whatever state the
    // abandoned attempt left behind. The abandoned PENDING order is
    // reaped by auto_cancel_stuck_pending_orders.
    orderAttempt.value = null
    await dropReservations()
    await cartStore.refreshCart()
    // Payment is now step 2 in the 3-step flow (0: info, 1: shipping, 2: payment)
    currentStep.value = 2
  }

  const onLoyaltyRedeemed = (discount: { amount: number, currency: string, points: number }) => {
    loyaltyDiscount.value = discount
  }

  const onLoyaltyCleared = () => {
    loyaltyDiscount.value = null
  }

  const onGiftCardApplied = (card: AppliedGiftCard) => {
    if (giftCards.value.some(existing => existing.code === card.code)) return
    giftCards.value = [...giftCards.value, card]
  }

  const onGiftCardRemoved = (code: string) => {
    giftCards.value = giftCards.value.filter(card => card.code !== code)
  }

  const trackGa4PaymentInfo = () => {
    if (paymentInfoTracked) return
    try {
      const paymentType = selectedPayWay.value?.key
        ? getPaymentMethodName(selectedPayWay.value.key)
        : undefined
      ga4.trackAddPaymentInfo({
        currency: cart.value?.currency ?? tenantStore.defaultCurrency,
        value: Number(cart.value?.totalPrice ?? 0),
        coupon: cart.value?.appliedCouponCodes?.length
          ? cart.value.appliedCouponCodes.join(',')
          : undefined,
        payment_type: paymentType,
        items: cartGa4Items(cart.value, $i18n.locale.value),
      })
      paymentInfoTracked = true
    }
    catch (pixelErr) {
      log.warn(
        'checkout:ga4AddPaymentInfo',
        String((pixelErr as Error)?.message ?? pixelErr),
      )
    }
  }

  /**
   * On from `leavingStep`, which validated. Nothing when the shopper is not on
   * it any more: two submits of one step in one task both validate, and the
   * second would skip the next step and its rules.
   */
  const nextStep = async (leavingStep: CheckoutStep) => {
    if (currentStep.value === leavingStep && leavingStep < CHECKOUT_STEP.payment) {
      // Leaving a step means it validated: any server errors it was
      // showing are answered.
      const { [leavingStep]: _answered, ...unanswered } = stepErrors.value
      stepErrors.value = unanswered
      currentStep.value++

      // GA4: add_shipping_info fires once when leaving the delivery step,
      // carrying the label the shopper saw.
      if (leavingStep === CHECKOUT_STEP.delivery && !shippingInfoTracked) {
        try {
          ga4.trackAddShippingInfo({
            currency: cart.value?.currency ?? tenantStore.defaultCurrency,
            value: Number(cart.value?.totalPrice ?? 0),
            coupon: cart.value?.appliedCouponCodes?.length
              ? cart.value.appliedCouponCodes.join(',')
              : undefined,
            shipping_tier: shippingMethodLabel(formState.shippingMethod, t),
            items: cartGa4Items(cart.value, $i18n.locale.value),
          })
          shippingInfoTracked = true
        }
        catch (pixelErr) {
          log.warn(
            'checkout:ga4AddShippingInfo',
            String((pixelErr as Error)?.message ?? pixelErr),
          )
        }
      }

      // Meta Pixel: AddPaymentInfo, TikTok: AddPaymentInfo and the Google
      // Ads add-payment-info conversion fire once when entering the
      // payment step. GA4's add_payment_info fires on payment submit
      // (`onSubmit`) once the shopper has chosen and submitted a method.
      if (currentStep.value === 2 && !metaEventIds.addPaymentInfo) {
        try {
          const value = Number(cart.value?.totalPrice ?? 0)
          const currency = cart.value?.currency ?? tenantStore.defaultCurrency
          const productIds = cartContentIds(cart.value)
          const eventId = metaPixel.trackAddPaymentInfo({
            currency,
            value,
            contentType: 'product',
            contentIds: productIds,
            numItems: cart.value?.totalItems ?? 0,
          })
          if (eventId) metaEventIds.addPaymentInfo = eventId

          tiktokPixel.trackAddPaymentInfo({
            currency,
            value,
            contentType: 'product',
            contents: cartTikTokContents(cart.value),
          })

          googleAds.trackAddPaymentInfo({ currency, value })
        }
        catch (pixelErr) {
          log.warn(
            'checkout:pixelAddPaymentInfo',
            String((pixelErr as Error)?.message ?? pixelErr),
          )
        }
      }
    }
  }

  /**
   * Called once when the customer enters the checkout flow. Fires:
   * * Meta InitiateCheckout (browser leg, deduped against the Django
   *   server leg via ``metaEventIds.initiateCheckout``)
   * * TikTok InitiateCheckout (browser-only, no dedup)
   * * GA4 begin_checkout (browser-only, no dedup)
   */
  const fireInitiateCheckout = () => {
    if (metaEventIds.initiateCheckout) return
    try {
      const value = Number(cart.value?.totalPrice ?? 0)
      const currency = cart.value?.currency ?? tenantStore.defaultCurrency
      const productIds = cartContentIds(cart.value)
      const eventId = metaPixel.trackInitiateCheckout({
        currency,
        value,
        contentType: 'product',
        contentIds: productIds,
        numItems: cart.value?.totalItems ?? 0,
      })
      if (eventId) metaEventIds.initiateCheckout = eventId

      openaiPixel.trackCheckoutStarted({
        currency,
        amount: value,
        contents: cartOpenAIContents(cart.value),
      })

      tiktokPixel.trackInitiateCheckout({
        currency,
        value,
        contentType: 'product',
        contents: cartTikTokContents(cart.value),
      })

      googleAds.trackBeginCheckout({ currency, value })

      ga4.trackBeginCheckout({
        currency,
        value,
        // The GA4 schema always had a coupon slot — populate it with
        // the server-attached codes so campaign reporting can segment
        // couponed checkouts.
        coupon: cart.value?.appliedCouponCodes?.length
          ? cart.value.appliedCouponCodes.join(',')
          : undefined,
        items: cartGa4Items(cart.value, $i18n.locale.value),
      })
    }
    catch (pixelErr) {
      log.warn(
        'checkout:pixelInitiateCheckout',
        String((pixelErr as Error)?.message ?? pixelErr),
      )
    }
  }

  const prevStep = () => {
    if (currentStep.value > 0) {
      currentStep.value--
    }
  }

  // Leaving the checkout drops a pending retry, and releases the stock held
  // for an order that was not placed.
  onBeforeUnmount(() => {
    checkoutLeft = true
    if (retryTimeoutId.value) clearTimeout(retryTimeoutId.value)
    if (reservationIds.value.length > 0 && !createdOrder.value) {
      releaseReservations(reservationIds.value)
        .catch(error => log.error({ action: 'checkout:releaseReservations', error }))
    }
  })

  return {
    currentStep,
    stepErrors,
    quote: checkoutQuote.quote,
    // The choices the quote on the page priced: the summary names its fee
    // and its points after them, never after a newer selection.
    quotedFor: checkoutQuote.quotedFor,
    // Asks for the quote again with the same choices, after a refusal.
    retryQuote: checkoutQuote.refresh,
    quotePending,
    // The summary says why when Django refuses a quote.
    quoteRefusal: checkoutQuote.refusal,
    offer,
    offerBusy,
    addOffer,
    // The legal texts that changed since the shopper was shown them: the
    // terms notice links them until the next submit.
    legalTextsChanged: legalTexts.changed,
    submitError,
    // Seconds until an order refused for an earlier one's payment can be sent
    // again; 0 when nothing waits.
    retryWait,
    createdOrder,
    isSubmitting,
    loyaltyDiscount,
    giftCards,
    stockError,
    isStripePayment,
    isVivaWalletPayment,
    isOnlinePayment,
    awaitsOnlinePayment,
    onSubmit,
    nextStep,
    prevStep,
    backToForm,
    onPaymentError,
    onLoyaltyRedeemed,
    onLoyaltyCleared,
    onGiftCardApplied,
    onGiftCardRemoved,
    fireInitiateCheckout,
  }
}
