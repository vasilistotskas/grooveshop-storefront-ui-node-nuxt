/**
 * The promotions a shopper can read about before building a cart, for the
 * `/offers` page and for the product page's offer panel (`Storefront/Offers.vue`,
 * `Product/Offers.vue` and the tenants' own). How a row reads (headline,
 * conditions, expiry) is `usePromotionOffer`'s.
 *
 * `languageCode` is not optional in practice: Django resolves an offer's
 * name and description server-side, so without it the page renders the
 * store's default language whatever locale it is on. The key carries the
 * locale too, or the first one fetched would be reused for the other.
 */

/** Every live public promotion of the store. */
export function usePublicPromotions() {
  const { locale } = useNuxtApp().$i18n

  return useApi('/api/promotions', {
    key: () => `public-offers-${locale.value}`,
    headers: useRequestHeaders(),
    query: { languageCode: locale },
    default: () => [],
  })
}

/**
 * The offers that matter to one product, split into those about the item
 * itself (it is named, given away or in a targeted category) and the
 * store-wide ones, which are true of every product and so are context
 * rather than news.
 *
 * Two-tier gate, fail CLOSED: the REQUEST is gated on the store's
 * `promotions` feature, not just the render. Django answers 404 for a
 * store without promotions, a wasted round trip on the hot product page
 * (58 of them in six hours on webside.gr). `default` still covers the
 * enabled-but-empty case.
 *
 * The rows are the offers as THIS shopper sees them. The price an offer
 * makes, and the earlier price, the percent and the price per unit beside
 * it, are the consumer's, and the response is cached for everybody. A
 * shopper with a wholesale price of the product is charged another one, so
 * their rows have none and say the offer's terms alone.
 *
 * An offer that ends while the page is open leaves it at that moment, and the
 * others are asked for again: the route keeps no answer past an offer's end.
 */
export async function useProductPromotions(productId: MaybeRefOrGetter<number>) {
  const { locale } = useNuxtApp().$i18n
  const promotionsEnabled = useStoreFeature('promotions')
  const { register, isWholesale } = useB2BPricing()
  onMounted(() => register(toValue(productId)))
  const inPageScope = useSetupScope()
  const momentPassed = useMomentPassed()

  const { data: offers, refresh } = await useApi(
    () => `/api/promotions/product/${toValue(productId)}`,
    {
      key: () => `product-offers-${toValue(productId)}-${locale.value}`,
      headers: useRequestHeaders(),
      query: { languageCode: locale },
      default: () => [],
      enabled: promotionsEnabled,
    },
  )

  /** The checkout refuses an offer from its `endsAt` on: the page lets go of it at that moment. */
  const endedBy = shallowRef(0)
  const runsNow = (offer: ProductPromotion) => offer.endsAt === null || Date.parse(offer.endsAt) > endedBy.value
  const running = computed(() => (promotionsEnabled.value ? (offers.value ?? []).filter(runsNow) : []))
  const nextEnd = computed(() => {
    const ends = running.value.flatMap(({ endsAt }) => endsAt === null ? [] : [Date.parse(endsAt)])
    return ends.length ? Math.min(...ends) : undefined
  })
  const oneEnded = momentPassed(() => nextEnd.value)
  inPageScope(() => watch(oneEnded, (ended) => {
    if (!ended) return
    endedBy.value = Date.now()
    // What it gave beside another one is in that one's price too.
    void refresh()
  }))

  const rows = computed(() => isWholesale(toValue(productId))
    ? running.value.map(offer => ({ ...offer, standing: 'TERMS' as const, price: null, priorPrice: null, announcedDiscountPercent: null, pricePerUnit: null }))
    : running.value)

  const specific = computed(() => rows.value.filter(o => o.relation !== 'ORDER'))
  const storeWide = computed(() => rows.value.filter(o => o.relation === 'ORDER'))

  /** The header counts what the card lists open. */
  const openCount = computed(() => specific.value.length || storeWide.value.length)

  return { rows, specific, storeWide, openCount }
}
