import type { RouteLocationRaw } from 'vue-router'

export interface ProductAssuranceRow {
  kind: 'delivery' | 'payment' | 'returns'
  icon: string
  text: string
  /**
   * The date the order is expected, worded as an estimate, under the row's
   * text when that text says something else (the delivery days). Without a
   * second line to sit under, the estimate is the text itself.
   */
  estimate?: string
  /** The line under the text, when the row has one. */
  note?: string
  /**
   * What the row's shipping line (its `note`, or its `text` when it has none)
   * may say on this page, so its place holds the longest of them from the
   * first paint and the cart's words move nothing (`ProductAssuranceLine`).
   */
  room?: ShippingLineRoom
  /** The ways to pay, one mark each: the payment row's own list. */
  marks?: PayWayMark[]
  to?: RouteLocationRaw
}

export interface ShippingLineRoom {
  /** What the server says to everyone: the product's own price. */
  standing: string
  /** What a cart on its way to free delivery would say. */
  cart: string
}

/** The longest delay `setTimeout` keeps (a signed 32-bit count of ms); a longer one fires at once. */
const MAX_TIMER_DELAY_MS = 2 ** 31 - 1

/** How long to wait before the one further request for a date Django still gave as it was. */
const EXPIRY_RETRY_MS = 10_000

/**
 * The purchase assurances under the product page's buy button: how long
 * delivery takes, what shipping the product costs, how the shopper can pay and
 * for how long they can return it.
 *
 * ONE reader for every design: both product pages draw the rows this
 * returns, and a design's own templates fetch nothing. The facts are the
 * store's (`useStoreAssuranceFacts`, which the `store_assurances` band reads
 * too); this picks the product page's three rows from them, and each hides
 * when its fact is missing (no delivery days entered, no active pay way, no
 * return window), so a store never promises what it has not said. The whole
 * box is the store's `productAssurances` preference, and needs the cart: a
 * browse-only store promises no delivery.
 *
 * The delivery row also states the day the order is expected when Django
 * has one (`estimate.estimatedDelivery`, null when the cheapest rate states
 * no days): "Estimated delivery by Thu 17/12", an estimate and never a
 * promise. The date is Django's; this only prints it.
 *
 * The delivery row also says what shipping THIS product costs
 * (`GET /api/shipping/product/<id>`, Django's price of a cart holding it
 * alone, as checkout would charge it): "shipping from 1,99 € · free over
 * 39,90 €", or that it ships free. It is the note under the delivery days,
 * or the row's own text for a store that entered none, and never sits under
 * the ways to pay, where it would read as a cash-on-delivery fee. It is
 * left out when Django has no price for it (the store ships nowhere, no
 * carrier takes it, or the request failed).
 *
 * That line keeps its place for as long as the page is open; only its words
 * change. The page is cached and says the same to everyone, and the shopper's
 * cart arrives in the browser: one with a free-shipping route is then told its
 * own distance ("12 € to go"), or that it ships free, in the same line. A
 * product that ships free by itself says so whatever the cart holds.
 *
 * `coversFreeShipping` is whether the row states what shipping costs, so the
 * product page draws no notice of its own beside it. It rests on the
 * product's price alone, never on the cart, so nothing appears or goes away
 * when the cart arrives.
 */
export async function useProductAssurances(productId: MaybeRefOrGetter<number | string>) {
  const { $i18n } = useNuxtApp()
  const preferred = useStorePreference('productAssurances')
  const label = computed(() => $i18n.t('product_assurances.label'))

  // A store that turned the box off asks for nothing.
  if (!preferred.value) {
    return { rows: computed<ProductAssuranceRow[]>(() => []), label, coversFreeShipping: computed(() => false) }
  }

  const { cart } = storeToRefs(useCartStore())
  /** The route to free shipping of a cart that holds something: an empty one is the visitor's without a cart. */
  const cartProgress = computed(() => cart.value?.items.length ? cart.value.freeShippingProgress : null)

  const cartEnabled = useStoreFeature('cart')
  // The mounted flag and the scope of the watchers below are made before the
  // first `await`, while the component instance is current.
  const mounted = useMounted()
  const inPageScope = useSetupScope()
  // Both start before either is awaited: a composable keeps its Nuxt context
  // only until its first `await`.
  const [facts, { data: shipping, refresh }] = await Promise.all([
    useStoreAssuranceFacts(),
    useApi(() => `/api/shipping/product/${toValue(productId)}`, {
      key: () => `shipping:product:${toValue(productId)}`,
      headers: useRequestHeaders(),
      enabled: cartEnabled,
    }),
  ])

  /** When the answer's date stops holding, in ms, or undefined when it states no end. */
  const validUntil = computed(() => {
    const until = shipping.value?.estimate?.estimatedDeliveryValidUntil
    return until ? new Date(until).getTime() : undefined
  })

  /**
   * The answer's date is past its validity: judged on the client after mount
   * only, so hydration agrees with the server's render, and turned at that
   * very moment by a timer, never by a clock that ticks past it.
   */
  const estimateExpired = shallowRef(false)
  let expiryTimer: ReturnType<typeof setTimeout> | undefined
  const judgeExpiry = (until: number) => {
    const left = until - Date.now()
    estimateExpired.value = left <= 0
    // A delay past setTimeout's limit fires at once: wait the limit, then judge again.
    if (left > 0) expiryTimer = setTimeout(() => judgeExpiry(until), Math.min(left, MAX_TIMER_DELAY_MS))
  }

  inPageScope(() => {
    watchEffect((onCleanup) => {
      const until = validUntil.value
      if (!mounted.value || until === undefined) {
        estimateExpired.value = false
        return
      }
      judgeExpiry(until)
      onCleanup(() => clearTimeout(expiryTimer))
    })
    // The watcher fires when the date turns past. The route stores no answer
    // whose date runs out within its cache time, so the refetch reaches
    // Django. A shopper's clock a little ahead of the server's asks before
    // Django's own cutoff and gets the same date again: it is asked for once
    // more, after a pause, and then never in a loop.
    watch(estimateExpired, async (expired, _before, onCleanup) => {
      let settled = false
      let retry: ReturnType<typeof setTimeout> | undefined
      onCleanup(() => {
        settled = true
        clearTimeout(retry)
      })
      if (!expired) return
      await refresh()
      // A fresh date has turned `estimateExpired` back by now, which settles it.
      await nextTick()
      if (!settled) retry = setTimeout(() => void refresh(), EXPIRY_RETRY_MS)
    })
  })

  // Money carries its currency (Django's estimate, the cart): format in it, not the page's.
  const money = (value: number, currency: string) => $i18n.n(value, { key: 'currency', currency })

  /** What shipping this product costs, in a line, the same for everyone. */
  const standingLine = computed(() => {
    const estimate = shipping.value?.estimate
    if (!estimate) return undefined
    if (estimate.free) return $i18n.t('product_assurances.ships_free')
    const price = money(estimate.price, estimate.currency)
    return estimate.freeShippingThreshold === null
      ? $i18n.t('product_assurances.shipping_from', { price })
      : $i18n.t('product_assurances.shipping_from_free_over', {
          price,
          amount: money(estimate.freeShippingThreshold, estimate.currency),
        })
  })

  /** How far the shopper's cart is from free shipping, when it has a route there. */
  const cartLine = computed(() => {
    const progress = cartProgress.value
    if (!progress) return undefined
    if (progress.free) return $i18n.t('product_assurances.cart_ships_free')
    if (progress.remainingAmount !== null) {
      return $i18n.t('product_assurances.cart_amount_left', { amount: money(progress.remainingAmount, cart.value!.currency) })
    }
    return progress.remainingQuantity === null
      ? undefined
      : $i18n.t('product_assurances.cart_items_left', { count: progress.remainingQuantity }, progress.remainingQuantity)
  })

  const shippingLine = computed(() => {
    if (standingLine.value === undefined || shipping.value?.estimate?.free) return standingLine.value
    return cartLine.value ?? standingLine.value
  })

  /** The place of the line: none for one whose words never change. */
  const room = computed<ShippingLineRoom | undefined>(() => {
    const estimate = shipping.value?.estimate
    if (!estimate || estimate.free || standingLine.value === undefined) return undefined
    return {
      standing: standingLine.value,
      cart: $i18n.t('product_assurances.cart_amount_left', { amount: money(estimate.freeShippingThreshold ?? estimate.price, estimate.currency) }),
    }
  })

  /** The day the order is expected, worded as an estimate; none when Django has none. */
  const estimateLine = computed(() => {
    const date = shipping.value?.estimate?.estimatedDelivery
    return date && !estimateExpired.value
      ? $i18n.t('product_assurances.delivery_estimate', { date: formatDeliveryDate(date, $i18n.locale.value) })
      : undefined
  })

  const delivery = computed<ProductAssuranceRow | null>(() => {
    const days = facts.value?.deliveryDays
    const shipping = shippingLine.value
    const estimate = estimateLine.value
    if (!days) {
      const text = estimate ?? shipping
      if (text === undefined) return null
      return { kind: 'delivery', icon: 'i-lucide-truck', text, note: estimate === undefined ? undefined : shipping, room: room.value }
    }

    const { min, max } = days
    // A delivery the store makes only to some regions says which.
    const regions = new Intl.ListFormat($i18n.locale.value, { type: 'conjunction' }).format(days.regions)
    const text = days.regions.length
      ? min === max
        ? $i18n.t('product_assurances.delivery_days_in', { count: min, regions }, min)
        : $i18n.t('product_assurances.delivery_range_in', { min, max, regions })
      : min === max
        ? $i18n.t('product_assurances.delivery_days', { count: min }, min)
        : $i18n.t('product_assurances.delivery_range', { min, max })
    return { kind: 'delivery', icon: 'i-lucide-truck', text, estimate, note: shipping, room: room.value }
  })

  const payment = computed<ProductAssuranceRow | null>(() => {
    const marks = facts.value?.payWayMarks
    return marks?.length
      ? { kind: 'payment', icon: 'i-lucide-credit-card', text: $i18n.t('product_assurances.payment_secure'), marks }
      : null
  })

  const returns = computed<ProductAssuranceRow | null>(() => {
    const days = facts.value?.returnDays
    if (!days) return null
    return {
      kind: 'returns',
      icon: 'i-lucide-undo-2',
      text: $i18n.t('product_assurances.returns', { count: days }, days),
      to: facts.value?.returnPolicy,
    }
  })

  const rows = computed<ProductAssuranceRow[]>(() =>
    [delivery.value, payment.value, returns.value].filter(row => row !== null),
  )

  return {
    rows,
    label,
    coversFreeShipping: computed(() => standingLine.value !== undefined),
  }
}
