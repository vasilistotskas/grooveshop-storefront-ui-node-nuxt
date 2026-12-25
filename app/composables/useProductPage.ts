import type { ComputedRef, InjectionKey } from 'vue'

/**
 * The product the page is of, as the page loaded it (`Storefront/ProductDetail`):
 * what `useProductDetail` returns, the store's promises about it, and whether
 * the page shows its reviews (the store has them on, and the page a section for
 * them), so the stars link to them, and the structured data lists them, only then.
 */
export interface ProductPage extends Awaited<ReturnType<typeof useProductDetail>> {
  assurances: Awaited<ReturnType<typeof useProductAssurances>>
  reviewsShown: ComputedRef<boolean>
}

const PRODUCT_PAGE: InjectionKey<ProductPage> = Symbol('product-page')

export function provideProductPage(page: ProductPage): void {
  provide(PRODUCT_PAGE, page)
}

/**
 * The page's product, for a section of the product page. The sections load
 * nothing of their own, so a saved template holds no product and its cached
 * answer is the same for every one. A section placed where no product is has
 * nothing to draw and fails; like any section that fails, it takes only itself
 * away (`PageSection/Renderer`).
 */
export function useProductPage(): ProductPage {
  const page = inject(PRODUCT_PAGE, undefined)
  if (!page) throw new Error('A section of the product page was drawn on a page without a product')
  return page
}
