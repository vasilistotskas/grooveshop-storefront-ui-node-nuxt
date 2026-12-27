/**
 * What reading the cart again found: a cart, that there is none (it was emptied in
 * another tab, or its shopper signed out there), or nothing, as the read failed. Of
 * the three only the last leaves on the page what may be true no more.
 */
export type CartRead = 'cart' | 'none' | 'failed'

export const useCartStore = defineStore('cart', () => {
  const nuxtApp = useNuxtApp()
  const { $i18n } = nuxtApp
  const { loggedIn } = useUserSession()
  // Capture the pixel + GA4 proxies at store-setup time so the
  // action body doesn't call ``useScriptMetaPixel`` /
  // ``useScriptTikTokPixel`` / ``useScriptGoogleAnalytics`` from
  // outside Nuxt's component setup context (Pinia store actions
  // persist across the app's lifecycle while individual page setups
  // come and go).
  const metaPixel = useMetaPixel()
  const tiktokPixel = useTikTokPixel()
  const openaiPixel = useOpenAIPixel()
  const ga4 = useGA4()
  const googleAds = useGoogleAds()
  const attribution = useRecommendationAttribution()
  // The `cart` feature, read from the tenant state: a plugin boots this
  // store before the tenant store is filled. A store without the cart makes
  // no cart request at all (Django answers 404 for it), whoever asks:
  // the setup plugin, a sign-in refreshing the cart, a click on a button.
  const tenant = useTenant()
  const cartOn = () => storeFeatureOn(tenant.value, 'cart')
  const orderAttribution = useOrderAttribution()
  const { tell } = useCartNotice()
  const cart = ref<Cart | null>(null)
  const inFlight = reactive(new Set<string>())
  const pending = computed(() => inFlight.size > 0)
  // True only while the cart is being loaded for the first time (no data yet).
  // Use this to gate loading skeletons so item mutations — which also flip
  // `pending` — don't unmount the list and destroy the quantity selector
  // mid-interaction.
  const initialLoading = computed(() => pending.value && cart.value === null)
  const error = ref<SerializedError | null>(null)
  // True once the first cart read has answered — with a cart or with
  // none (a visitor who never added anything gets a 204). `cart` alone
  // cannot tell "no cart" from "not asked yet".
  const loaded = ref(false)
  // The last read did not get through: what the store holds, nothing too, is
  // not what Django said last.
  const readFailed = ref(false)

  const getCartItems = computed(() => cart.value?.items ?? [])
  /**
   * What these lines earn at the base rate. Each product's points are
   * rounded down per unit, so this can fall a little short of the award,
   * which rounds per line, and never promises more than it.
   */
  const getPotentialPoints = computed(() =>
    getCartItems.value.reduce((total, item) => total + item.product.potentialPoints * (item.quantity ?? 0), 0),
  )
  const getCartTotalItems = computed(() => cart.value?.totalItems ?? 0)
  const getCartItemIds = computed(() => cart.value?.items?.map(item => item.id) ?? [])
  const getCartProductIds = computed(() => cart.value?.items?.map(item => item.product.id) ?? [])

  // The offers the cart is just short of, less the free-shipping ones:
  // Django has already weighed those as routes of `freeShippingProgress`,
  // which is the one free-shipping line a cart shows.
  const getOfferNearMisses = computed(() =>
    cart.value?.promotionNearMiss?.filter(miss => !miss.freeShipping) ?? [])

  /** The lines the checkout would refuse, each with what is wrong with it. */
  const problemLines = computed(() => getCartItems.value.flatMap((item) => {
    const problem = cartLineProblem(item)
    return problem ? [{ item, problem }] : []
  }))

  const hasProblems = computed(() => problemLines.value.length > 0)

  /** Whether the checkout takes this cart: there is something in it, and no line it would refuse. */
  const canCheckOut = computed(() => getCartItems.value.length > 0 && !hasProblems.value)

  const getCartItemById = (id: number) =>
    cart.value?.items?.find(item => item.id === id) ?? null

  const getCartItemByProductId = (id: number) =>
    cart.value?.items?.find(item => item.product.id === id) ?? null

  /**
   * Fan out add_to_cart / remove_from_cart analytics for a signed
   * cart quantity change (``+2`` = two units added). EVERY quantity
   * increase is an add_to_cart — including bumping a product that is
   * already in the cart (that path previously fired nothing, so only
   * the first-ever add of a product produced events). Decreases map
   * to GA4's ``remove_from_cart`` only: Meta and TikTok define no
   * standard removal event. Tracking must never break the cart UX —
   * failures are logged and swallowed.
   *
   * Exposed on the store for flows that mutate the cart server-side
   * (e.g. order reorder) and therefore bypass the create/update/delete
   * actions above.
   *
   * `metaEventId` is the id the request that changed the cart sent for
   * Meta's server copy of the AddToCart (`serverEventId`), so the pixel's
   * event carries the same one.
   *
   * `offerPrice` is what the added unit costs with the offer it was added
   * for (`checkoutOffer` of the quote). Every event says it but Meta's: its
   * server copy says the product's own price (Django's `meta_capi`), and two
   * copies of one event say the same value.
   */
  function trackCartQuantityChange(
    productId: number,
    delta: number,
    unitPrice: number,
    product: Product | null | undefined,
    metaEventId: string | undefined,
    offerPrice: number | undefined,
  ) {
    if (!delta) return
    try {
      const quantity = Math.abs(delta)
      const currency = cart.value?.currency ?? useTenantStore().defaultCurrency
      const paidPrice = offerPrice ?? unitPrice
      const value = Number((paidPrice * quantity).toFixed(2))
      const ga4Item = ga4ItemFromProduct(
        product ?? getCartItemByProductId(productId)?.product ?? { id: productId },
        $i18n.locale.value,
        { quantity, price: paidPrice },
      )

      if (delta > 0) {
        metaPixel.trackAddToCart({
          currency,
          value: Number((unitPrice * quantity).toFixed(2)),
          contentIds: [String(productId)],
          contents: [
            {
              id: String(productId),
              quantity,
              itemPrice: unitPrice,
            },
          ],
          contentType: 'product',
        }, { eventID: metaEventId })

        openaiPixel.trackItemsAdded({
          currency,
          amount: value,
          contents: [
            {
              id: String(productId),
              contentType: 'product',
              quantity,
            },
          ],
        })

        tiktokPixel.trackAddToCart({
          currency,
          value,
          contentType: 'product',
          contents: [
            {
              contentId: String(productId),
              quantity,
              price: paidPrice,
            },
          ],
        })

        googleAds.trackAddToCart({ currency, value })

        ga4.trackAddToCart({
          currency,
          value,
          items: [ga4Item],
        })
      }
      else {
        ga4.trackRemoveFromCart({
          currency,
          value,
          items: [ga4Item],
        })
      }
    }
    catch (pixelErr) {
      log.warn(
        'cart:trackQuantityChange',
        String((pixelErr as Error)?.message ?? pixelErr),
      )
    }
  }

  function metaEventHeader(eventId: string | undefined): Record<string, string> {
    return eventId ? { [META_EVENT_ID_HEADER]: eventId } : {}
  }

  /**
   * When what the store holds was asked for, on a clock that ticks at every
   * request and every change. A read is not in the queue below, since a slow
   * first one would hold up every add, so its answer can come after that of a
   * change made meanwhile: older than what is held, it would take the added line
   * off the page.
   */
  let clock = 0
  let heldAsOf = 0
  let changedAt = 0
  /** What the newest read answered. */
  let lastRead: RetrieveCartResponse | null = null

  /** The cart is another one now: no answer to a read sent before this is taken. */
  function cartChanged() {
    heldAsOf = changedAt = ++clock
  }

  /** Take the cart a change answered with. */
  function takeCart(changed: Cart | null) {
    tell(changed)
    cart.value = changed
    readFailed.value = false
    cartChanged()
  }

  /**
   * Read the cart from Django and take the answer, a cart or none, when it is the
   * newest. One that a change overtook is dropped and the cart read again. One
   * that only a later read overtook is dropped for that read's answer, which the
   * store holds already.
   *
   * It ends with the cart held as it is asked for, as a change does (`held`):
   * the answer names its cart in the cookie, which would bring one back that was
   * let go. One asked for while the session forgets a cart waits for that (`letGo`).
   */
  async function readCart(): Promise<RetrieveCartResponse | null> {
    const headers = useRequestHeaders()
    const { signal } = held
    await letGo
    for (;;) {
      const askedAt = ++clock
      const read = await whileHeld(signal, $api<RetrieveCartResponse | null>('/api/cart', { method: 'GET', signal, headers })) ?? null
      // Before the answer may be dropped: what it tells once does not come again (`useCartNotice`).
      tell(read)
      if (askedAt > heldAsOf) {
        heldAsOf = askedAt
        cart.value = lastRead = read
        readFailed.value = false
        return read
      }
      if (askedAt > changedAt) return lastRead
    }
  }

  /**
   * Cart-changing calls run one at a time, in the order they were made.
   * Each of them answers with the whole cart, and the cart is set from the
   * answer: two in flight at once can be answered out of order, and the
   * older snapshot would then replace the newer one (a line Django accepted
   * missing from the screen, with no reload to put it back). One after the
   * other, the answers arrive in the order Django applied the changes. A
   * failed call leaves the queue to the next.
   *
   * Each is of the cart held as it is asked for (`held`), and ends with it: one
   * still queued is not sent, and `task` gives its calls the `signal`. It then
   * rejects as aborted (`isAborted`), which nobody is told of.
   */
  let changes: Promise<unknown> = Promise.resolve()
  let held = new AbortController()
  /** The session forgetting the last cart that was let go. */
  let letGo: Promise<unknown> = Promise.resolve()
  function serialized<T>(task: (signal: AbortSignal) => Promise<T>): Promise<T> {
    // Pending from the call on, queued or running.
    const opId = crypto.randomUUID()
    inFlight.add(opId)
    const { signal } = held
    const run = changes.then(() => {
      signal.throwIfAborted()
      return task(signal)
    })
    changes = run.catch(() => {})
    return run.finally(() => inFlight.delete(opId))
  }

  /**
   * The answer to a read or a change of the cart, unless that cart was let go
   * meanwhile: it may have come just before. A refusal of the shopper's sign-in
   * ends it (`endRejectedSession`), and their cart leaves the page with them.
   */
  async function whileHeld<T>(signal: AbortSignal, answer: Promise<T>): Promise<T> {
    try {
      return await answer
    }
    catch (err) {
      await endRejectedSession(err)
      throw err
    }
    finally {
      signal.throwIfAborted()
    }
  }

  /** A change that failed, told by the store and logged; not one that ended with its cart. */
  function noteFailure(action: string, err: unknown) {
    if (isAborted(err)) return
    log.error({ action, error: err })
    error.value = serializeError(err)
  }

  /** `offerPrice`: what the unit costs with the offer it is added for, for the events. */
  const createCartItem = (body: CartItemCreateRequestWritable, { offerPrice }: { offerPrice?: number } = {}) =>
    serialized(signal => addLine(body, offerPrice, signal))
  const updateCartItem = (id: number, body: CartItemUpdateRequest) => serialized(signal => changeLine(id, body, signal))
  const deleteCartItem = (id: number) => serialized(signal => removeLine(id, signal))
  const clearCart = () => serialized(signal => emptyCart(signal))

  /**
   * Take the cart a cart-changing call answers with (a coupon applied or
   * removed) as the cart, in its turn among the other changes. The call takes
   * the `signal` it is given.
   */
  async function changeCart(request: (signal: AbortSignal) => Promise<Cart>) {
    await serialized(async (signal) => {
      takeCart(await whileHeld(signal, request(signal)))
    })
  }

  async function addLine(body: CartItemCreateRequestWritable, offerPrice: number | undefined, signal: AbortSignal) {
    if (!cartOn()) return
    try {
      // The one choke point every add-to-cart goes through (product
      // page, card, suggestion tile): carry the strip impression the
      // shopper reached this product from, if there is one, so the
      // backend can attach the eventual order line to it exactly.
      const recommendationImpressionId = await attribution.take(body.product)
      // The tab's first-touch source (the same capture the order sends):
      // Django records it on the cart the first time one is set.
      const orderSource = orderAttribution.read()
      const metaEventId = metaPixel.serverEventId()
      // Django answers with the cart the add left behind: no reload.
      takeCart(await whileHeld(signal, $api('/api/cart/items', {
        method: 'POST',
        signal,
        headers: { ...useRequestHeaders(), ...metaEventHeader(metaEventId) },
        body: {
          ...body,
          ...(recommendationImpressionId ? { recommendationImpressionId } : {}),
          ...(orderSource ? { attribution: orderSource } : {}),
        },
      })))
      error.value = null

      // Analytics fire only after the cart was successfully updated
      // (so a server-side rejection — out of stock, invalid product —
      // never produces a pixel event). The added item is looked up
      // from the returned cart so value/currency reflect what the
      // server actually persisted.
      const productId = body.product
      const addedItem = cart.value?.items?.find(
        item => item.product?.id === productId,
      )
      if (addedItem) {
        const unitPrice = Number(
          addedItem.product?.finalPrice ?? addedItem.product?.price ?? 0,
        )
        trackCartQuantityChange(
          productId,
          Number(body.quantity ?? addedItem.quantity ?? 1),
          unitPrice,
          addedItem.product,
          metaEventId,
          offerPrice,
        )
      }
      else {
        // A silent miss here is indistinguishable from "analytics
        // broken" — make the skip observable.
        log.warn(
          'cart:trackQuantityChange',
          `product ${productId} not found in the returned cart — add_to_cart not tracked`,
        )
      }
    }
    catch (err) {
      noteFailure('cart:createItem', err)
      throw err
    }
  }

  async function changeLine(id: number, body: CartItemUpdateRequest, signal: AbortSignal) {
    if (!cartOn()) return
    // Snapshot BEFORE the PUT — the quantity delta decides whether
    // this update tracks as add_to_cart (increase) or
    // remove_from_cart (decrease).
    const prevQuantity = Number(getCartItemById(id)?.quantity ?? 0)
    // A quantity bump on a line the shopper just reached through a
    // strip carries the impression the same way an add does.
    const lineProductId = getCartItemById(id)?.product?.id
    const recommendationImpressionId = typeof lineProductId === 'number'
      ? await attribution.take(lineProductId)
      : undefined
    try {
      const metaEventId = metaPixel.serverEventId()
      takeCart(await whileHeld(signal, $api(`/api/cart/items/${id}`, {
        method: 'PUT',
        signal,
        headers: { ...useRequestHeaders(), ...metaEventHeader(metaEventId) },
        body: recommendationImpressionId
          ? { ...body, recommendationImpressionId }
          : body,
      })))
      error.value = null

      const updatedItem = getCartItemById(id)
      if (updatedItem?.product?.id) {
        const newQuantity = Number(updatedItem.quantity ?? body.quantity ?? 0)
        const unitPrice = Number(
          updatedItem.product?.finalPrice ?? updatedItem.product?.price ?? 0,
        )
        trackCartQuantityChange(
          updatedItem.product.id,
          newQuantity - prevQuantity,
          unitPrice,
          updatedItem.product,
          metaEventId,
          undefined,
        )
      }
    }
    catch (err) {
      noteFailure('cart:updateItem', err)
      // Django judged the product as it is now, which the line on the page may
      // not show yet: switched off, or fewer left.
      if (wasRefused(err)) await refreshCart()
      throw err
    }
  }

  async function removeLine(id: number, signal: AbortSignal) {
    if (!cartOn()) return
    // Snapshot the item BEFORE the DELETE so the analytics event has
    // accurate price/quantity. Polling the cart afterwards would
    // miss the row entirely (it's gone).
    const removedItem = cart.value?.items?.find(item => item.id === id)
    try {
      await whileHeld(signal, $api(`/api/cart/items/${id}`, {
        method: 'DELETE',
        signal,
        headers: useRequestHeaders(),
      }))
      cartChanged()
      await refreshCart()
      error.value = null

      if (removedItem?.product?.id) {
        const unitPrice = Number(
          removedItem.product?.finalPrice ?? removedItem.product?.price ?? 0,
        )
        trackCartQuantityChange(
          removedItem.product.id,
          -Number(removedItem.quantity ?? 1),
          unitPrice,
          removedItem.product,
          undefined,
          undefined,
        )
      }
    }
    catch (err) {
      noteFailure('cart:deleteItem', err)
      throw err
    }
  }

  /**
   * Empty the cart ("Empty cart"): Django deletes the cart and the session
   * forgets it, so there is no cart until the next item starts one. Each
   * line leaves the analytics the way a single removal does.
   */
  async function emptyCart(signal: AbortSignal) {
    if (!cartOn()) return
    const removedItems = cart.value?.items ?? []
    try {
      await whileHeld(signal, $api('/api/cart', {
        method: 'DELETE',
        signal,
        headers: useRequestHeaders(),
      }))
      takeCart(null)
      error.value = null
      for (const item of removedItems) {
        if (!item.product?.id) continue
        trackCartQuantityChange(
          item.product.id,
          -Number(item.quantity ?? 1),
          Number(item.product.finalPrice ?? item.product.price ?? 0),
          item.product,
          undefined,
          undefined,
        )
      }
    }
    catch (err) {
      noteFailure('cart:clear', err)
      throw err
    }
  }

  /** Has the session forget its cart. Says whether it did. */
  async function forgetCart(): Promise<boolean> {
    if (!cartOn()) return true
    try {
      await $api('/api/cart/clear-session', { method: 'POST' })
      return true
    }
    catch (err) {
      log.error({ action: 'cart:clearSession', error: err })
      return false
    }
  }

  /**
   * A read that did not get through; not one that ended with its cart. A sign-in
   * Django takes no more is no fault: the server may meet it on any page, and
   * the browser ends it (`endRejectedSession`). Nor is one whose session was
   * replaced while it was out.
   */
  function noteFailedRead(action: string, err: unknown, context?: ReturnType<typeof cartLoadContext>) {
    if (isAborted(err)) return
    readFailed.value = true
    const entry = { action, error: err, ...context }
    const status = statusOf(err)
    if (status === 401 || status === SESSION_REPLACED) log.warn(entry)
    else log.error(entry)
  }

  /** Where a cart load ran, for the logs: the page, and whether it hydrated cached markup. */
  function cartLoadContext() {
    return {
      signedIn: loggedIn.value,
      page: import.meta.client ? window.location.pathname : undefined,
      cachedPage: Boolean(nuxtApp.payload.isCached),
    }
  }

  async function setupCart() {
    if (!cartOn()) return
    const opId = crypto.randomUUID()
    inFlight.add(opId)
    try {
      const data = await readCart()
      error.value = null
      // A signed-in shopper always has a cart in Django (the API creates
      // one on read), so no cart here means the load went wrong upstream
      // and the shopper now sees an empty cart over their real one. Kept
      // at error level: production samples warnings.
      if (loggedIn.value && !data) {
        log.error({ action: 'cart:setup:signed-in-without-cart', ...cartLoadContext() })
      }
    }
    catch (err) {
      noteFailedRead('cart:setup', err, cartLoadContext())
    }
    finally {
      inFlight.delete(opId)
      loaded.value = true
    }
  }

  /**
   * Reads the cart from Django again and says what it found (`CartRead`). A
   * failure is logged, unless the cart was let go meanwhile, and leaves the cart
   * on the page as it was, which a caller that must show the cart as it is now
   * (checkout after a quote changed) cannot accept.
   */
  async function refreshCart(): Promise<CartRead> {
    if (!cartOn()) return 'none'
    try {
      return await readCart() ? 'cart' : 'none'
    }
    catch (err) {
      noteFailedRead('cart:refresh', err)
      return 'failed'
    }
  }

  /**
   * Adopt the cart the shopping assistant created for a browser that had
   * none, as the storefront keeps a guest cart it made itself
   * (`/api/cart/claim`).
   */
  async function claimCart(uuid: string) {
    if (!cartOn()) return
    const { signal } = held
    await letGo
    try {
      takeCart(await whileHeld(signal, $api<RetrieveCartResponse>('/api/cart/claim', {
        method: 'POST',
        signal,
        body: { uuid },
      })))
    }
    catch (err) {
      if (!isAborted(err)) log.error({ action: 'cart:claim', error: err })
    }
  }

  /**
   * Let the cart go: an order was made of it (`letOrderedCartGo`), or its shopper
   * signed out. Every read and change asked of it ends here, so no late answer
   * brings it back or names it in the cookie again, and what is asked from now on
   * waits: a product added while the session forgets the old cart (a button on the
   * order's confirmation) starts the next one, and is not taken away with it.
   * Says whether the session let it go; a failure is logged.
   */
  function cleanCartState(): Promise<boolean> {
    held.abort()
    held = new AbortController()
    // Gone from the page at once: what is added meanwhile is a new line, never a
    // change of one the next cart does not hold.
    takeCart(null)
    error.value = null
    inFlight.clear()
    const opId = crypto.randomUUID()
    inFlight.add(opId)
    // One after the other: the end of an earlier one must not take the next cart along.
    const forgotten = letGo.then(forgetCart).finally(() => inFlight.delete(opId))
    changes = letGo = forgotten
    return forgotten
  }

  return {
    cart,
    loaded,
    pending,
    initialLoading,
    error,
    getCartItems,
    getPotentialPoints,
    getCartTotalItems,
    getCartItemIds,
    getCartProductIds,
    getOfferNearMisses,
    getCartItemById,
    getCartItemByProductId,
    problemLines,
    hasProblems,
    canCheckOut,
    readFailed,
    setupCart,
    refreshCart,
    changeCart,
    claimCart,
    createCartItem,
    updateCartItem,
    deleteCartItem,
    clearCart,
    cleanCartState,
    trackCartQuantityChange,
  }
})
