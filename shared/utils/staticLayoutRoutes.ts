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
}

/** The kinds of record a template can be drawn for: one page per product, category, blog post or author. */
export type LayoutRecordKind = 'product' | 'category' | 'blogPost' | 'blogAuthor'

/**
 * A template the page of every record of a kind draws (every blog post,
 * around its own article: `app/pages/blog/post/[id]/[slug].vue`, each
 * design's `Storefront/BlogPost.vue`): it has no address of its own. The
 * editor and a share link preview it on a record of the store
 * (`useBuilderPreviewRecord`), a change to it reaches every such page, and
 * the record gives the page its title and description for search engines.
 */
export interface RecordLayoutTemplate {
  readonly record: LayoutRecordKind
  readonly requiresLayout: false
  readonly designs?: undefined
  readonly anchor?: undefined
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
 * route that renders it, every one each design's blog post draws has
 * the record `blogPost`, `requiresLayout` exactly for the pages whose body answers
 * 404 without one, and nothing else is.
 */
export const STATIC_LAYOUT_ROUTES = {
  'home': { path: '/', requiresLayout: false },
  'products': { path: '/products', requiresLayout: false },
  'blog': { path: '/blog', requiresLayout: false },
  'blog-post': { record: 'blogPost', requiresLayout: false },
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

/** The anchor of each page type that has one, by page type. */
export const PAGE_ANCHORS = Object.fromEntries(Object.entries(STATIC_LAYOUT_ROUTES).flatMap(([pageType, route]) =>
  'anchor' in route ? [[pageType, route.anchor]] : [])) as Readonly<Record<AnchoredPageType, string>>

const ANCHOR_TYPES: ReadonlySet<string> = new Set(Object.values(PAGE_ANCHORS))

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
 * for by name): the route that renders it, and for a template every blog
 * post draws, the blog, where the posts are.
 */
export function staticLayoutAddress(pageType: StaticLayoutPageType): `/${string}` {
  return staticLayoutPath(pageType) ?? STATIC_LAYOUT_ROUTES.blog.path
}
