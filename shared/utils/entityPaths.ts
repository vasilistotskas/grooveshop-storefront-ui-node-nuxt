import { LEGAL_ROUTE_BY_SLUG } from './legalPages.ts'
import { isStaticLayoutPageType, staticLayoutAddress } from './staticLayoutRoutes.ts'
import type { LayoutRecordKind } from './staticLayoutRoutes.ts'

/**
 * Where a record of the store is served, before the locale prefix: the one
 * place that writes these routes. The address a page links to a record and
 * the address a link of the page builder resolves to both come from here,
 * so a route that moves is changed once.
 */

/** The route the products are served under, before their id and slug. */
const PRODUCT_ROUTE = '/products'

export const productPath = (id: number, slug: string): string => `${PRODUCT_ROUTE}/${id}/${slug}`

/** The route the product categories are served under, before their id and slug. */
const CATEGORY_ROUTE = '/products/category'

export const categoryPath = (id: number, slug: string): string => `${CATEGORY_ROUTE}/${id}/${slug}`

/** The route every blog post is served under, before its id and slug. */
const BLOG_POST_ROUTE = '/blog/post'

export const blogPostPath = (id: number, slug: string): string => `${BLOG_POST_ROUTE}/${id}/${slug}`

/** The route the blog's categories are served under, before their id and slug. */
const BLOG_CATEGORY_ROUTE = '/blog/category'

export const blogCategoryPath = (id: number, slug: string): string => `${BLOG_CATEGORY_ROUTE}/${id}/${slug}`

/** The route the blog's authors are served under, before their id. */
const BLOG_AUTHOR_ROUTE = '/blog/author'

export const blogAuthorPath = (id: number): string => `${BLOG_AUTHOR_ROUTE}/${id}`

/** The route the store's own texts are served under, before their slug. */
const CONTENT_PAGE_ROUTE = '/info'

/** The routes each kind of record a template is drawn for is served under, before its id; a legal page's is its whole address (`contentPagePath`). */
export const RECORD_ROUTES: Readonly<Record<LayoutRecordKind, readonly string[]>> = {
  product: [PRODUCT_ROUTE],
  category: [CATEGORY_ROUTE],
  blogPost: [BLOG_POST_ROUTE],
  blogCategory: [BLOG_CATEGORY_ROUTE],
  blogAuthor: [BLOG_AUTHOR_ROUTE],
  contentPage: [CONTENT_PAGE_ROUTE, ...LEGAL_ROUTE_BY_SLUG.values()],
}

/** Whether `route` (an address without its locale prefix, query and fragment) is the page of one record of `kind`. */
export function isRecordPath(kind: LayoutRecordKind, route: string): boolean {
  if (kind === 'contentPage') return RECORD_ROUTES.contentPage.slice(1).includes(route) || new RegExp(`^${CONTENT_PAGE_ROUTE}/[^/]+$`).test(route)
  const under = `${RECORD_ROUTES[kind][0]}/`
  return route.startsWith(under) && /^\d+(\/[^/]+)?$/.test(route.slice(under.length))
}

/**
 * A page of the store by its page type. A page type a static route renders is
 * served at that route (`home` at `/`, not `/home`, which only redirects), a
 * template the page of every record draws leads to the list of them
 * (`staticLayoutAddress`), and one no page lists leads nowhere (`undefined`);
 * any other is a custom page at `/<pageType>`.
 */
export const pagePath = (pageType: string): string | undefined =>
  isStaticLayoutPageType(pageType) ? staticLayoutAddress(pageType) : `/${pageType}`

/**
 * A content page by slug. A legal page is served at its own route
 * (`LEGAL_ROUTE_BY_SLUG`) rather than at `/info/<slug>`, which would 301 to it.
 */
export const contentPagePath = (slug: string): string => LEGAL_ROUTE_BY_SLUG.get(slug) ?? `${CONTENT_PAGE_ROUTE}/${slug}`
