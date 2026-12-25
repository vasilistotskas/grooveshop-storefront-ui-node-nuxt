/**
 * The one search a product listing makes per render: its page of products
 * AND every count and range the filter column draws (`sidebarFacets`:
 * category, brand and attribute-value counts, the price, likes and views
 * ranges).
 *
 * The listing, the filter controls, the chips and the page's structured
 * data all read it. They call this composable with the same scope, so
 * they ask the same question and share its one request: a reader that
 * arrives while it is in flight joins it, one that arrives after takes
 * the render's answer (`serverRenderCachedData`).
 *
 * No `key` of its own: Nuxt's is made of the address and the query, so an
 * answer belongs to the question it was asked for. Under one key for every
 * page and filter, going back while page 2 was on its way gave page 1's
 * address page 2's products: Nuxt holds a changed query until the request in
 * flight is answered, and `dedupe: 'defer'` drops it for good when that
 * request was the list's first (#857).
 *
 * The page and the items per page are state of the listing, not of one
 * reader, so they live here: the sidebar's request must carry the same
 * `limit` and `offset` as the listing's, or the two would be two keys'
 * worth of options.
 */

/** Matches the toolbar's default. */
const DEFAULT_LIMIT = 12

/**
 * Facets the filter column draws. `category`, `brand` and the three stat
 * facets are answered the sidebar's way by `sidebarFacets`.
 */
const SIDEBAR_FACETS = 'category,brand,attribute_values,effective_price,likes_count,view_count'

export function useProductListingSearch(categoryId: MaybeRefOrGetter<number | undefined>) {
  const { $i18n } = useNuxtApp()
  const locale = computed(() => $i18n.locale.value)
  const { filters, hasActiveFilters } = useProductFilters()

  const limit = useState<number>('product-listing-limit', () => DEFAULT_LIMIT)
  // The URL is the single source of truth for the page; `hasActiveFilters`
  // includes every filter plus a non-default sort (`countListingFilters`).
  const page = useListPage(hasActiveFilters)
  const offset = computed(() => (page.value - 1) * limit.value)

  // The page's own category (when on a category page) unioned with the
  // URL's category filter, as the comma-joined string the API expects.
  const categories = computed(() => {
    const scoped = scopedCategories(filters.value.categories, toValue(categoryId))
    return scoped.length > 0 ? scoped.join(',') : undefined
  })

  const request = useApi<ProductMeiliSearchResponse>(
    '/api/products/search',
    {
      query: {
        query: computed(() => filters.value.search || undefined),
        priceMin: computed(() => filters.value.priceMin),
        priceMax: computed(() => filters.value.priceMax),
        likesMin: computed(() => filters.value.likesMin),
        viewsMin: computed(() => filters.value.viewsMin),
        categories,
        attributeValues: computed(() => filters.value.attributeValues.length > 0 ? filters.value.attributeValues.join(',') : undefined),
        brands: computed(() => filters.value.brands.length > 0 ? filters.value.brands.join(',') : undefined),
        inStock: computed(() => filters.value.inStock || undefined),
        onOffer: computed(() => filters.value.onOffer || undefined),
        sort: computed(() => filters.value.sort),
        languageCode: locale,
        limit,
        offset,
        facets: SIDEBAR_FACETS,
        sidebarFacets: true,
        // The category page's own category: it scopes the price range
        // and is not a filter (`categories` carries that).
        scopeCategory: computed(() => toValue(categoryId)),
      },
      // A later reader joins the request in flight instead of cancelling it.
      dedupe: 'defer',
    },
  )

  // While a new question is out, `data` still holds the last answer: the
  // filter column keeps its counts and the toolbar its total, but its products
  // are another page's, so the list has none until its own arrive.
  const products = computed(() => request.status.value === 'pending' ? undefined : request.data.value)

  return { request, products, limit, page, offset }
}
