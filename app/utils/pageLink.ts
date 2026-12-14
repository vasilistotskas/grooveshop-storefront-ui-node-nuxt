import type { LocationQuery } from 'vue-router'

/** The query parameter a paginated list names its page in. */
export const PAGE_QUERY_KEY = 'page'

/**
 * The page a URL's query names: a whole number from 1 up, else the first.
 * `?page=0`, `?page=abc` and `?page=2.5` all name page 1, the one the
 * list renders for them. Paginated public lists read this through
 * `useListPage` so the head knows whether `?page` belongs in the canonical;
 * private/account lists call `pageOfQuery` directly.
 */
export function pageOfQuery(query: LocationQuery): number {
  const page = Number(query[PAGE_QUERY_KEY])
  return Number.isInteger(page) && page > 0 ? page : 1
}

/**
 * The link to page `target` of the list on the current route: every other
 * query parameter kept (the filters, the sort), page 1 without `?page`,
 * which is the list's own address.
 *
 * The one builder of a paginated list's page links: the product listing
 * and the blog lists' page numbers both draw their links from it, so each
 * page is a real `<a href>` a crawler can follow.
 */
export function pageLocation(
  route: { path: string, query: LocationQuery },
  target: number,
): { path: string, query: LocationQuery } {
  const others = Object.fromEntries(
    Object.entries(route.query).filter(([key]) => key !== PAGE_QUERY_KEY),
  )
  return {
    path: route.path,
    query: target === 1 ? others : { ...others, [PAGE_QUERY_KEY]: String(target) },
  }
}

/**
 * `url` as the address of `page`: any query or hash it carries is dropped
 * (a visitor's `?utm_source=...` is not part of the address), and `?page`
 * is added from page 2 on. Head callers pass `useCanonicalListPage()`, so
 * only an unfiltered paginated list emits `?page=N` while non-list pages
 * and filtered/sorted views pass 1 and strip the query.
 */
export function withPageQuery(url: string, page: number): string {
  const bare = url.split(/[?#]/)[0]!
  return page > 1 ? `${bare}?${PAGE_QUERY_KEY}=${page}` : bare
}
