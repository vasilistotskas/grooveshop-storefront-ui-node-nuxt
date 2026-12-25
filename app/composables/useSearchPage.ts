import type { InjectionKey } from 'vue'

/** The search the page runs (`useStorefrontSearch`), which its anchor (`search_results`) draws. */
export type SearchPage = Awaited<ReturnType<typeof useStorefrontSearch>>

const SEARCH_PAGE: InjectionKey<SearchPage> = Symbol('search-page')

export function provideSearchPage(page: SearchPage): void {
  provide(SEARCH_PAGE, page)
}

/** The page's search. Drawn where no page searches, the results have none and fail. */
export function useSearchPage(): SearchPage {
  const page = inject(SEARCH_PAGE, undefined)
  if (!page) throw new Error('The search results were drawn on a page that runs no search')
  return page
}
