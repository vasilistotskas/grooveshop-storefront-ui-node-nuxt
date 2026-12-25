/** A template one static route renders, at that route. */
export interface StaticLayoutRoute {
  /** The route that renders the page type's layout. */
  readonly path: `/${string}`
  /**
   * Whether the route answers 404 until the store publishes the page.
   * The others render their own content with or without one and exist
   * on every store.
   */
  readonly requiresLayout: boolean
  /**
   * The designs the page type exists for (tenant schemas, as a block's
   * `designs`); none named means every design. A page type whose content
   * belongs to one design's own sections is declared so, and the other
   * stores' catalogue does not list it as a template.
   */
  readonly designs?: readonly string[]
  /**
   * The page's ANCHOR: the section that is its working part (the contact
   * form), by block type. The page always draws it exactly once, whatever
   * the store saved (`withPageAnchor`), so what a page is for can never be
   * hidden, copied or lost. The block says the same (`anchorOf`).
   */
  readonly anchor?: string
  /**
   * The page answers a search (`?query=`): every answer has a title of its own
   * and stays out of search engines, so the page has no search-engine copy
   * (`builderPageSettingFields`), and a preview of it searches for a word of the
   * store's newest product (`builderPreviewWord`), to have results to show.
   */
  readonly answersSearch?: true
}

/** The kinds of record a template can be drawn for: one page per product, product category, blog post, blog category or author. */
export type LayoutRecordKind = 'product' | 'category' | 'blogPost' | 'blogCategory' | 'blogAuthor'

/**
 * A template the page of every record of a kind draws (every product and every
 * category, whose working part is the anchor: `Storefront/ProductDetail.vue`, each
 * design's `Storefront/ProductsCategory.vue`; every blog post, blog category and
 * author: each design's `Storefront/BlogPost.vue` and so on): it has no
 * address of its own. The
 * editor and a share link preview it on a record of the store
 * (`useBuilderPreviewRecord`), a change to it reaches every such page, and
 * the record gives the page its title and description for search engines.
 */
export interface RecordLayoutTemplate {
  readonly record: LayoutRecordKind
  readonly requiresLayout: false
  readonly designs?: undefined
  /** As `StaticLayoutRoute.anchor`: the product page's buy box, a category's list of products, a post's article. */
  readonly anchor?: string
  /**
   * The page opens with its anchor: a document that holds none gets it before
   * its sections, not after them (`anchorOpensPage`). A product and an article
   * come before what a store adds; a form or a list, after it.
   */
  readonly anchorFirst?: true
  /**
   * The sections of the page for a store that never saved it, by block type
   * and in order, the anchor among them; `standardIn` where a design has them
   * in another order. Left out, the anchor alone (`standardPageTypes`).
   */
  readonly standard?: readonly string[]
  readonly standardIn?: Readonly<Record<string, readonly string[]>>
}

/** Where a link to a template with no address of its own leads: the page its records are listed on. */
const RECORD_LISTS: Readonly<Record<LayoutRecordKind, `/${string}`>> = {
  product: '/products',
  category: '/products',
  blogPost: '/blog',
  blogCategory: '/blog/categories',
  blogAuthor: '/blog',
}

/**
 * The builder pages the storefront's own routes render (the templates), by
 * page type: a STATIC route and the route that renders it, or the pages of
 * every record of a kind (`record`).
 *
 * Every other published layout is a custom page: the catch-all
 * `app/pages/[slug].vue` serves it at `/<pageType>` (`isCustomPageSlug`),
 * and the sitemap lists it there. A page type in this map belongs to its
 * route and nowhere else. The catch-all used to serve the `home` layout
 * at `/home` as well, a second copy of `/` with its own canonical, on
 * every store; now it refuses these page types, and `nuxt.config.ts`
 * moves `/<pageType>` to its route with a 301 wherever the two differ
 * (`/home` → `/`).
 *
 * `test/unit/source-rules/static-layout-routes.spec.ts` pins the map to
 * the pages: every page type a static page renders is here, under the
 * route that renders it, every one a record's page draws has that
 * record, `requiresLayout` exactly for the pages whose body answers
 * 404 without one, and nothing else is.
 */
export const STATIC_LAYOUT_ROUTES = {
  'home': { path: '/', requiresLayout: false },
  'products': { path: '/products', requiresLayout: false, anchor: 'product_listing' },
  'products-category': { record: 'category', requiresLayout: false, anchor: 'product_listing' },
  'product': {
    record: 'product',
    requiresLayout: false,
    anchor: 'product_main',
    anchorFirst: true,
    standard: ['product_main', 'product_reviews', 'product_suggestions'],
    standardIn: { webside: ['product_main', 'product_suggestions', 'product_reviews'] },
  },
  'search': { path: '/search', requiresLayout: false, anchor: 'search_results', answersSearch: true },
  'blog': { path: '/blog', requiresLayout: false, anchor: 'blog_listing' },
  'blog-category': { record: 'blogCategory', requiresLayout: false, anchor: 'blog_listing' },
  'blog-categories': { path: '/blog/categories', requiresLayout: false, anchor: 'blog_category_list' },
  'blog-author': { record: 'blogAuthor', requiresLayout: false, anchor: 'blog_author' },
  'blog-post': { record: 'blogPost', requiresLayout: false, anchor: 'article', anchorFirst: true },
  // Inside an article's text, where a section cannot be a neighbour of the anchor.
  'blog-post-middle': { record: 'blogPost', requiresLayout: false },
  'contact': { path: '/contact', requiresLayout: false, anchor: 'contact_form' },
  'feedback': { path: '/feedback', requiresLayout: false, anchor: 'feedback_form' },
  'withdrawal': { path: '/withdrawal', requiresLayout: false, anchor: 'withdrawal_form' },
  'about': { path: '/about', requiresLayout: true },
  'vision': { path: '/vision', requiresLayout: true },
  'what-is-microlearning': { path: '/what-is-microlearning', requiresLayout: true, designs: ['webside'] },
  'why-microlearning': { path: '/why-microlearning', requiresLayout: true, designs: ['webside'] },
} as const satisfies Readonly<Record<string, StaticLayoutRoute | RecordLayoutTemplate>>

export type StaticLayoutPageType = keyof typeof STATIC_LAYOUT_ROUTES

/** The page types whose working part is a section (`StaticLayoutRoute.anchor`). */
export type AnchoredPageType = { [P in StaticLayoutPageType]: (typeof STATIC_LAYOUT_ROUTES)[P] extends { anchor: string } ? P : never }[StaticLayoutPageType]

/** Those one body draws from their sections alone (`Storefront/TemplatePage.vue`); the body of any other loads what its anchor shows. */
export type TemplatePageType = Exclude<{ [P in AnchoredPageType]: (typeof STATIC_LAYOUT_ROUTES)[P] extends { path: string } ? P : never }[AnchoredPageType], 'products' | 'search' | 'blog' | 'blog-categories'>

/** The anchor of each page type that has one, by page type. */
export const PAGE_ANCHORS = Object.fromEntries(Object.entries(STATIC_LAYOUT_ROUTES).flatMap(([pageType, route]) =>
  'anchor' in route ? [[pageType, route.anchor]] : [])) as Readonly<Record<AnchoredPageType, string>>

const ANCHOR_TYPES: ReadonlySet<string> = new Set(Object.values(PAGE_ANCHORS))

/**
 * The sections of a page with an anchor for a store that never saved it, by
 * block type and in order, as `design` (a tenant schema) has them.
 */
export function standardPageTypes(pageType: AnchoredPageType, design?: string | null): readonly string[] {
  const route: StaticLayoutRoute | RecordLayoutTemplate = STATIC_LAYOUT_ROUTES[pageType]
  const named = 'record' in route ? (design && route.standardIn?.[design]) || route.standard : undefined
  return named ?? [PAGE_ANCHORS[pageType]]
}

/** The page types that open with their anchor (`RecordLayoutTemplate.anchorFirst`), which the catalogue tells Django. */
export const ANCHOR_FIRST_PAGES: readonly AnchoredPageType[] = (Object.keys(PAGE_ANCHORS) as AnchoredPageType[])
  .filter(pageType => 'anchorFirst' in STATIC_LAYOUT_ROUTES[pageType])

/** Where a page draws its anchor when the store's sections hold none: before them (`ANCHOR_FIRST_PAGES`), else after them. */
export function anchorOpensPage(anchor: string): boolean {
  return ANCHOR_FIRST_PAGES.some(pageType => PAGE_ANCHORS[pageType] === anchor)
}

/** Whether a section is a page's working part, by its block type. */
export function isPageAnchor(componentType: string): boolean {
  return ANCHOR_TYPES.has(componentType)
}

/**
 * The page types a design has: every one that names no `designs` and every
 * one that names `design`. Without a design, all of them.
 */
export function staticLayoutPageTypesFor(design?: string): StaticLayoutPageType[] {
  return (Object.keys(STATIC_LAYOUT_ROUTES) as StaticLayoutPageType[]).filter((pageType) => {
    const { designs }: StaticLayoutRoute | RecordLayoutTemplate = STATIC_LAYOUT_ROUTES[pageType]
    return design === undefined || designs === undefined || designs.includes(design)
  })
}

export function isStaticLayoutPageType(pageType: string): pageType is StaticLayoutPageType {
  return Object.hasOwn(STATIC_LAYOUT_ROUTES, pageType)
}

/** The kind of record whose every page draws a page type's layout (`RecordLayoutTemplate`), if it is such a template. */
export function layoutRecordKind(pageType: string): LayoutRecordKind | undefined {
  if (!isStaticLayoutPageType(pageType)) return undefined
  const route: StaticLayoutRoute | RecordLayoutTemplate = STATIC_LAYOUT_ROUTES[pageType]
  return 'record' in route ? route.record : undefined
}

/**
 * The route that renders a page type's layout by itself, or `undefined` for
 * a template the page of every record draws, which has none.
 */
export function staticLayoutPath(pageType: StaticLayoutPageType): `/${string}` | undefined {
  const route: StaticLayoutRoute | RecordLayoutTemplate = STATIC_LAYOUT_ROUTES[pageType]
  return 'path' in route ? route.path : undefined
}

/**
 * Where a link to a page type leads (a builder link, `/<pageType>` asked
 * for by name): the route that renders it, and for a template the page of
 * every record draws, the page that lists them.
 */
export function staticLayoutAddress(pageType: StaticLayoutPageType): `/${string}` {
  const route: StaticLayoutRoute | RecordLayoutTemplate = STATIC_LAYOUT_ROUTES[pageType]
  return 'record' in route ? RECORD_LISTS[route.record] : route.path
}

/** Whether a page answers a search (`StaticLayoutRoute.answersSearch`). */
export function layoutAnswersSearch(pageType: string): boolean {
  return isStaticLayoutPageType(pageType) && 'answersSearch' in STATIC_LAYOUT_ROUTES[pageType]
}
