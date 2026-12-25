import type { ComputedRef, InjectionKey } from 'vue'

/**
 * What a page that lists products says around the list: the whole store's
 * (`Storefront/ProductsIndex`) or one category's (`Storefront/ProductsCategory`),
 * whose name and texts these are. Which products it lists is `provideListingScope`'s.
 */
export interface ListingPage {
  title: ComputedRef<string>
  /** One line under the title, as plain text. */
  description?: ComputedRef<string | undefined>
  /** The category's rich text above the products, and below them. */
  intro?: ComputedRef<string>
  footer?: ComputedRef<string>
}

const LISTING_PAGE: InjectionKey<ListingPage> = Symbol('listing-page')

export function provideListingPage(page: ListingPage): void {
  provide(LISTING_PAGE, page)
}

/** The page's texts, for its anchor (`product_listing`). Drawn where no page lists products, it has nothing to say and fails. */
export function useListingPage(): ListingPage {
  const page = inject(LISTING_PAGE, undefined)
  if (!page) throw new Error('The product listing was drawn on a page that lists no products')
  return page
}
