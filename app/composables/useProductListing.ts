/**
 * The product listing, apart from its drawing: the search the URL's
 * filters describe, one page of its products, the page and items-per-page
 * the shopper chose, the scroll that survives a change of sort or
 * density, the words for an empty result, and the shopper's favourites
 * among the products on screen.
 *
 * Shared by every drawing of the listing (`Products/List.vue` and the
 * tenants' own), so the request and the page logic are decided once.
 * Call it from a `<script setup>`; it registers every lifecycle hook
 * before its one `await`, like every async composable here.
 */
export async function useProductListing(options: {
  /**
   * The category a category page is about. It is the PAGE context, not a
   * URL filter (the category lives in the route path, not `?category=`),
   * so it is merged into the search query rather than going through
   * `useProductFilters()`'s URL state. Absent on the store-wide listing.
   */
  categoryId: MaybeRefOrGetter<number | undefined>
}) {
  const route = useRoute()
  const { $i18n } = useNuxtApp()
  const t = $i18n.t.bind($i18n)
  const {
    filters,
    updateFilters,
    hasActiveFilters,
    activeFilterCount,
  } = useProductFilters()

  // The one search of the render: this page of products and the filter
  // column's counts (see useProductListingSearch). Started here and awaited
  // last: the hooks below must be registered before the first `await`, or
  // they lose their component.
  const { request, products, limit, page } = useProductListingSearch(options.categoryId)

  // Ref to the product grid container for scroll-to-top functionality
  const productGridRef = ref<HTMLElement | null>(null)

  // Track scroll position for preservation on sort/view density changes
  const savedScrollPosition = ref<number | null>(null)
  const shouldPreserveScroll = ref(false)

  /**
   * Generate contextual empty state message based on active filters
   * Provides specific suggestions to help users find products
   */
  const emptyStateDescription = computed(() => {
    // No filters active - generic message
    if (!hasActiveFilters.value) {
      return t('products.no_results.no_filters')
    }

    // Build contextual suggestions based on active filters
    const suggestions: string[] = []

    if (filters.value.search) {
      suggestions.push(t('products.no_results.try_different_search'))
    }

    if (filters.value.priceMin !== undefined || filters.value.priceMax !== undefined) {
      suggestions.push(t('products.no_results.try_broader_price'))
    }

    if (filters.value.categories.length > 0) {
      suggestions.push(t('products.no_results.try_different_category'))
    }

    if (filters.value.likesMin !== undefined) {
      suggestions.push(t('products.no_results.try_lower_popularity'))
    }

    if (filters.value.viewsMin !== undefined) {
      suggestions.push(t('products.no_results.try_lower_views'))
    }

    if (filters.value.attributeValues.length > 0) {
      suggestions.push(t('products.no_results.try_different_attributes'))
    }

    if (filters.value.brands.length > 0) {
      suggestions.push(t('products.no_results.try_different_brands'))
    }

    if (filters.value.inStock || filters.value.onOffer) {
      suggestions.push(t('products.no_results.try_any_availability'))
    }

    // Return first suggestion or generic message
    if (suggestions.length > 0) {
      return suggestions[0]
    }

    return t('products.no_results.description')
  })

  /** The URL a page control points at, so each one is a real link. */
  const pageLink = (target: number) => pageLocation(route, target)

  // Handle page changes - update URL only
  const handlePageChange = (newPage: number) => {
    if (newPage === pageOfQuery(route.query)) return // Already on this page

    navigateTo({
      query: pageLocation(route, newPage).query,
      replace: true, // Use replace to avoid cluttering history
    })
  }

  // Scroll to top of product grid when page changes (unless preserving scroll)
  watch(page, () => {
    if (shouldPreserveScroll.value) {
      // Don't scroll on page changes when preserving scroll position
      return
    }

    if (productGridRef.value) {
      productGridRef.value.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }
  })

  const { data: lastAnswer, status } = request

  // While a page loads, the grid keeps the height of the products it takes the
  // place of, whatever rows their cards had, so the page links under it stay
  // where they are. Read before the products leave the screen; the first load
  // has none, and there the skeletons are as tall as they are.
  const gridHeight = ref<number>()
  watch(status, (now) => {
    if (now === 'pending') gridHeight.value = productGridRef.value?.querySelector<HTMLElement>(':scope > ol')?.offsetHeight
  })
  const loadingGridStyle = computed(() =>
    gridHeight.value ? { height: `${gridHeight.value}px`, overflow: 'hidden' } : undefined)

  const totalResults = computed(() => lastAnswer.value?.estimatedTotalHits || 0)
  const totalPages = computed(() => Math.ceil(totalResults.value / limit.value))
  // The page links stay while a page loads: the one just pressed holds the focus.
  const showPagination = computed(() => totalPages.value > 1 && (status.value === 'pending' || Boolean(products.value?.results?.length)))

  // Handle sort changes from Toolbar
  const handleSortChange = async (value: string) => {
    // Save current scroll position before sort change
    savedScrollPosition.value = window.scrollY
    shouldPreserveScroll.value = true

    await updateFilters({ sort: value })

    // Restore scroll position after DOM updates (with small delta allowed)
    await nextTick(() => {
      if (savedScrollPosition.value !== null) {
        // Allow up to 100px delta as per requirements
        const targetScroll = Math.max(0, savedScrollPosition.value)
        window.scrollTo({
          top: targetScroll,
          behavior: 'instant', // Use instant to avoid jarring animation
        })

        // Reset flags after restoration
        savedScrollPosition.value = null
        shouldPreserveScroll.value = false
      }
    })
  }

  // Handle items per page changes from Toolbar
  const handleItemsPerPageChange = (value: number) => {
    // Save current scroll position before view density change
    savedScrollPosition.value = window.scrollY
    shouldPreserveScroll.value = true

    limit.value = value
    // Reset to page 1 when changing items per page
    handlePageChange(1)

    // Restore scroll position after DOM updates (with small delta allowed)
    nextTick(() => {
      if (savedScrollPosition.value !== null) {
        // Allow up to 100px delta as per requirements
        const targetScroll = Math.max(0, savedScrollPosition.value)
        window.scrollTo({
          top: targetScroll,
          behavior: 'instant', // Use instant to avoid jarring animation
        })

        // Reset flags after restoration
        savedScrollPosition.value = null
        shouldPreserveScroll.value = false
      }
    })
  }

  // Reset page to 1 when filters change (excluding page and sort)
  // Sort changes should preserve scroll position, not reset page
  // Use a ref to track previous filter values for accurate comparison
  const previousFilters = ref<string | null>(null)

  watch(
    () => ({
      search: filters.value.search,
      priceMin: filters.value.priceMin,
      priceMax: filters.value.priceMax,
      likesMin: filters.value.likesMin,
      viewsMin: filters.value.viewsMin,
      categories: filters.value.categories.join(','), // Convert to string for proper comparison
      attributeValues: filters.value.attributeValues.join(','), // Convert to string for proper comparison
      brands: filters.value.brands.join(','),
      inStock: filters.value.inStock,
      onOffer: filters.value.onOffer,
      // Note: sort is intentionally excluded - sort changes preserve scroll position
    }),
    (newFilters) => {
      const newFiltersStr = JSON.stringify(newFilters)

      // Initialize on first run
      if (previousFilters.value === null) {
        previousFilters.value = newFiltersStr
        return
      }

      // Only reset if filters actually changed
      if (newFiltersStr !== previousFilters.value) {
        previousFilters.value = newFiltersStr

        // Reset to page 1 if not already there
        if (pageOfQuery(route.query) !== 1) {
          handlePageChange(1)
        }
      }
    },
    { immediate: true },
  )

  await request

  return {
    filters,
    updateFilters,
    hasActiveFilters,
    activeFilterCount,
    products,
    status,
    productGridRef,
    emptyStateDescription,
    limit,
    page,
    totalResults,
    totalPages,
    showPagination,
    loadingGridStyle,
    pageLink,
    handlePageChange,
    handleSortChange,
    handleItemsPerPageChange,
  }
}
