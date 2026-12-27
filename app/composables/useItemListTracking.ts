import type { ComponentPublicInstance, InjectionKey } from 'vue'

const SELECT_PRODUCT: InjectionKey<(id: number) => void> = Symbol('select-product')

type ListProduct = Product | ProductCard | ProductMeiliSearchResult | RecentlyViewedProduct

/**
 * One list owns the impression and the order, including cards a design draws its own way (`resolvePart`).
 * `offset` is how many products earlier pages hold, so an item's index is its place in the whole list.
 * It is read when the products change: while the next page loads, the cards on screen are still
 * the last page's, and so are their places.
 */
export function useItemListTracking(
  id: () => string | undefined,
  name: () => string,
  products: () => readonly ListProduct[],
  offset: () => number,
) {
  const section = useTrackingSection()
  const { locale } = useI18n({ useScope: 'global' })
  const ga4 = useGA4()
  const listElement = useTemplateRef<HTMLElement | ComponentPublicInstance>('listElement')
  const context = () => ({ item_list_id: section?.().section.id ?? id(), item_list_name: name() })
  const shownOffset = ref(offset())

  function item(product: ListProduct, index: number) {
    // Meilisearch's id identifies a translation. The card links to its master.
    const source = 'master' in product ? { ...product, id: product.master } : product
    return {
      ...ga4ItemFromProduct(source, locale.value, { name: 'name' in product ? product.name : undefined }),
      index: shownOffset.value + index,
    }
  }

  function selectItem(index: number) {
    const product = products()[index]
    if (product) ga4.trackSelectItem({ ...context(), items: [item(product, index)] })
  }

  provide(SELECT_PRODUCT, (id) => {
    selectItem(products().findIndex(product => product.id === id))
  })

  const viewed = ref(false)
  // Another page, sort or search keeps the list mounted: its new products are a new impression.
  watch(() => products().map(product => product.id).join(), () => {
    shownOffset.value = offset()
    viewed.value = false
  })
  // From consent on, a list already on screen included.
  useListVisibility(() => {
    const element = unrefElement(listElement)
    return ga4.canTrack.value && !viewed.value && element instanceof HTMLElement && products().length ? element : undefined
  }, () => {
    ga4.trackViewItemList({ ...context(), items: products().map((product, index) => item(product, index)) })
    viewed.value = true
  })
  return selectItem
}

export function useProductSelection() {
  return inject(SELECT_PRODUCT, undefined)
}
