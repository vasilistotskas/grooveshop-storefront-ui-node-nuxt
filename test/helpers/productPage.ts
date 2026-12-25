import { defineComponent, h } from 'vue'
// The files the page is made of, loaded before a test mounts it: fetched while
// it waits, the first one took longer than its `flushPromises` on a busy machine.
import '~/components/Storefront/Product/Main.vue'
import '~/components/Storefront/Product/SavedPage.vue'
import '~/components/variants/webside/Storefront/ProductDetail.vue'
import { resolvePage } from '~/utils/variantRegistry'

/**
 * The product page of the route's product, drawn as a store of the design
 * `schemaName` has it, through the registry the route reads: one page component
 * serves every design, which finds its sections by the store's schema.
 */
export function productPageIn(schemaName: string) {
  return defineComponent({
    setup() {
      const store = useTenantStore()
      store.setConfig({ ...store.config!, schemaName })
      const { id } = useRoute().params as { id: string }
      const page = resolvePage('product', schemaName)
      return () => h(page, { productId: id })
    },
  })
}
