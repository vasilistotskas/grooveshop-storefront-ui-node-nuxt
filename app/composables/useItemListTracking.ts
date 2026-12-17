import type { ComponentPublicInstance, InjectionKey } from 'vue'

const SELECT_PRODUCT: InjectionKey<(id: number) => void> = Symbol('select-product')

type ListProduct = Product | ProductCard | ProductMeiliSearchResult | RecentlyViewedProduct

/** One list owns the impression and the order, including cards rendered through design slots. */
export function useItemListTracking(
  id: () => string | undefined,
  name: () => string,
  products: () => readonly ListProduct[],
) {
  const section = useTrackingSection()
  const { locale } = useI18n()
  const ga4 = useGA4()
  const listElement = useTemplateRef<Element | ComponentPublicInstance>('listElement')
  const context = () => ({ item_list_id: section?.().section.id ?? id(), item_list_name: name() })

  function item(product: ListProduct, index: number) {
    // Meilisearch's id identifies a translation. The card links to its master.
    const source = 'master' in product ? { ...product, id: product.master } : product
    return {
      ...ga4ItemFromProduct(source, locale.value, { name: 'name' in product ? product.name : undefined }),
      index,
    }
  }

  function selectItem(index: number) {
    if (!ga4.canTrack.value) return
    const product = products()[index]
    if (product) ga4.trackSelectItem({ ...context(), items: [item(product, index)] })
  }

  provide(SELECT_PRODUCT, (id) => {
    selectItem(products().findIndex(product => product.id === id))
  })

  const viewed = ref(false)
  useGA4Visibility(ga4.canTrack, () => {
    const element = unrefElement(listElement)
    return !viewed.value && element instanceof Element && products().length ? [element] : []
  }, () => {
    ga4.trackViewItemList({ ...context(), items: products().map(item) })
    viewed.value = true
  })
  return selectItem
}

export function useProductSelection() {
  return inject(SELECT_PRODUCT, undefined)
}
