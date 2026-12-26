import type { MaybeRefOrGetter } from 'vue'

type Priced = Pick<Product, 'finalPrice' | 'effectivePrice' | 'priorPrice' | 'announcedDiscountPercent' | 'pricePerUnit'>

/**
 * The price THIS shopper pays for a product on screen, the one to strike
 * through beside it, and both for one unit (`perUnit`, drawn by
 * `ProductPricePerUnit` wherever the price is).
 *
 * Wholesale price hydration is client-only: retail renders first, then
 * swaps — the cached anonymous catalogue HTML and product API responses
 * must never carry a per-customer price (see `useB2BPricing`). Call it
 * from a component's setup; the id is registered on mount. A list of
 * products registers its ids itself and prices each row with
 * `useB2BPricing`'s `pricingOf`.
 *
 * `productId` is passed apart from `product` because a search hit carries
 * the product's id in `master`, not `id`. A product that has not loaded
 * yet (`null` / `undefined`) has no price.
 */
export function useShopperPrice(
  productId: MaybeRefOrGetter<number>,
  product: MaybeRefOrGetter<Priced>,
): { displayFinalPrice: ComputedRef<number>, wasPrice: ComputedRef<number | undefined>, announcement: ComputedRef<PriceAnnouncement | undefined>, perUnit: ComputedRef<ShopperPricePerUnit | undefined> }
export function useShopperPrice(
  productId: MaybeRefOrGetter<number | undefined>,
  product: MaybeRefOrGetter<Priced | null | undefined>,
): { displayFinalPrice: ComputedRef<number | undefined>, wasPrice: ComputedRef<number | undefined>, announcement: ComputedRef<PriceAnnouncement | undefined>, perUnit: ComputedRef<ShopperPricePerUnit | undefined> }
export function useShopperPrice(
  productId: MaybeRefOrGetter<number | undefined>,
  product: MaybeRefOrGetter<Priced | null | undefined>,
) {
  const { register, pricingOf } = useB2BPricing()
  onMounted(() => {
    const id = toValue(productId)
    if (id) register(id)
  })

  const pricing = computed(() => {
    const current = toValue(product)
    return current ? pricingOf(toValue(productId), current) : undefined
  })
  const displayFinalPrice = computed(() => pricing.value?.price)
  const wasPrice = computed(() => pricing.value?.wasPrice)
  const announcement = computed(() => pricing.value?.announcement)
  const perUnit = computed(() => pricing.value?.perUnit)

  return { displayFinalPrice, wasPrice, announcement, perUnit }
}
