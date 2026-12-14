/**
 * What delivery the cart costs as it is, at the cheapest: the cart's
 * "Μεταφορικά από X" (owner, 2026-12-09), shown in the cart summary of every
 * design and in the cart drawer while free shipping does not apply.
 *
 * Django prices it as checkout would (`GET /api/shipping/cart`): to the
 * store's first shipping country, after the cart's free-shipping threshold
 * and its own promotions, leaving out every delivery that cannot carry it.
 * It is asked again whenever the cart's lines, total, weight or codes
 * change, and not at all while the cart already ships free
 * (`freeShippingProgress`) or is empty. Every reader shares the one key and
 * the same gate, which depends on the cart alone: Nuxt keeps the options of
 * the reader that made a key's entry and fetches nothing for a key that
 * changed while that entry was disabled, so a reader-specific gate would
 * leave the others on the old cart's price.
 *
 * `free` is true when delivery costs nothing: the cart ships free
 * (`freeShippingProgress`), or Django prices its cheapest delivery at
 * nothing (a carrier the store gives away without a threshold). `from` is
 * the price to show, in its currency, or `null`: free, unknown, or not
 * asked.
 *
 * Both are worked out for one country (`countryCode` on each answer). A
 * checkout passes the country its form names: once the shopper chose
 * another, neither shows, and the delivery is priced on the next step.
 */
export function useCartShippingFrom(options: {
  /** The country the shopper chose (alpha-2), empty while none is. */
  country?: MaybeRefOrGetter<string | null | undefined>
} = {}) {
  const { cart } = storeToRefs(useCartStore())
  const cartOn = useStoreFeature('cart')

  const shipsFree = computed(() => cart.value?.freeShippingProgress?.free === true)

  /** What moves the price: the lines, the total, the weight (a carrier's
   * cap) and the codes applied. */
  const signature = computed(() => {
    const items = cart.value?.items ?? []
    if (!items.length) return ''
    return [
      items.map(item => `${item.id}x${item.quantity}`).join(','),
      cart.value?.totalPrice ?? 0,
      cart.value?.totalWeightGrams ?? 0,
      (cart.value?.appliedCouponCodes ?? []).join(','),
    ].join('|')
  })

  const { data } = useApi('/api/shipping/cart', {
    key: () => `shipping:cart:${signature.value}`,
    headers: useRequestHeaders(),
    enabled: computed(() => cartOn.value && signature.value !== '' && !shipsFree.value),
  })

  /** Whether a figure worked out for `priced` holds for the shopper's
   * country: none chosen yet, or that one. */
  const holdsFor = (priced: string | null | undefined) => {
    const chosen = toValue(options.country)
    return !chosen || chosen === priced
  }

  const free = computed(() => {
    if (shipsFree.value) return holdsFor(cart.value?.freeShippingProgress?.countryCode)
    const estimate = data.value?.estimate
    return estimate?.free === true && holdsFor(estimate.countryCode)
  })

  const from = computed(() => {
    const estimate = data.value?.estimate
    if (free.value || !estimate || !holdsFor(estimate.countryCode)) return null
    return { price: estimate.price, currency: estimate.currency }
  })

  return { from, free }
}
