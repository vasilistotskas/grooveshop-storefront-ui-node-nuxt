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
  /**
   * Search engines are told not to index the page (`defineRouteRules({ robots: false })`
   * on its page file): Django's IndexNow does not announce it either.
   * `test/unit/source-rules/static-layout-routes.spec.ts` holds this flag
   * to the page files, both ways.
   */
  readonly noindex?: true
}

/**
 * The only sections a page takes that is somebody's own (a message's, whose
 * address holds a key; the cart, the checkout, the account and the sign-in,
 * `PRIVATE_PAGES`), by block type: text, a picture with text, questions, trust
 * marks, promises, a call to action and spacing.
 */
export const PRIVATE_PAGE_SECTIONS = ['rich_text', 'media_text', 'faq', 'trust_badges', 'store_assurances', 'cta_banner', 'spacer', 'divider'] as const

/** The kinds of record a template can be drawn for: one page per product, product category, blog post, blog category, author or content page (`/info/<slug>` and the four legal pages). */
export type LayoutRecordKind = 'product' | 'category' | 'blogPost' | 'blogCategory' | 'blogAuthor' | 'contentPage'

/**
 * A template the page of every record of a kind draws (every product and every
 * category, whose working part is the anchor: `Storefront/ProductDetail.vue`, each
 * design's `Storefront/ProductsCategory.vue`; every blog post, blog category and
 * author: each design's `Storefront/BlogPost.vue` and so on; every text of the
 * store: `Storefront/Info.vue` and `Storefront/Legal.vue`): it has no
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

/**
 * A template drawn at addresses no link of the store can name: the messages a
 * mail's or a payment's own address opens (`Storefront/MessagePage.vue`), the
 * page of an address nobody serves (`ErrorScreen.vue`), and a page that is
 * somebody's own (`PRIVATE_PAGES`), which is previewed on sample data at an
 * address of its own. Such a page is in no cache, no sitemap and no search
 * engine, and has no search-engine copy.
 */
export interface OutletLayoutTemplate {
  /** An address that draws it for the editor's preview: a message's with a key no mail ever held, one the catch-all refuses, or a private page's own (`privatePreviewPath`). */
  readonly preview: `/${string}`
  readonly requiresLayout: false
  readonly designs?: undefined
  readonly anchor: string
  readonly anchorFirst: true
  /**
   * The anchor stays above every section of the store, whatever the document's
   * order (`withPageAnchor`): to confirm, or to stop the mail, is never further
   * down than it was.
   */
  readonly anchorLeads?: true
  /** The only sections it takes besides its anchor, by block type, as the catalogue tells Django (`templateAccepts`). */
  readonly accepts?: readonly string[]
  /**
   * What no button of the store's sections does on this page, whichever section,
   * form or window it stands in: the server leaves such a
   * button out (`pageDocumentOf`) and the editor does not offer it. Each is a
   * `BuilderActionKind`, which `pageTakesAction` holds: this file imports nothing.
   */
  readonly refusesActions?: readonly string[]
  /** As `RecordLayoutTemplate.standard`. */
  readonly standard?: readonly string[]
}

/** Any template of the storefront's own routes. */
export type LayoutTemplate = StaticLayoutRoute | RecordLayoutTemplate | OutletLayoutTemplate

/** Where a link to a template with no address of its own leads: the page its records are listed on. The store's texts are listed on none. */
const RECORD_LISTS: Readonly<Record<Exclude<LayoutRecordKind, 'contentPage'>, `/${string}`>> = {
  product: '/products',
  category: '/products',
  blogPost: '/blog',
  blogCategory: '/blog/categories',
  blogAuthor: '/blog',
}

/** The template of a page that is somebody's own (`PRIVATE_PAGES`): its working part first, whatever the store saved, and only the sections of the short list. */
const privatePage = <Key extends string, Anchor extends string>(key: Key, anchor: Anchor) => ({
  preview: `/_builder/template/${key}`,
  requiresLayout: false,
  anchor,
  anchorFirst: true,
  anchorLeads: true,
  accepts: PRIVATE_PAGE_SECTIONS,
} as const)

/**
 * The builder pages the storefront's own routes render (the templates), by
 * page type: a STATIC route and the route that renders it, the pages of
 * every record of a kind (`record`), or addresses no link can name (`preview`).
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
 * record or preview, `requiresLayout` exactly for the pages whose body answers
 * 404 without one, `noindex` exactly for the pages that set `robots: false`,
 * and nothing else is.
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
  'search': { path: '/search', requiresLayout: false, anchor: 'search_results', answersSearch: true, noindex: true },
  'blog': { path: '/blog', requiresLayout: false, anchor: 'blog_listing' },
  'blog-category': { record: 'blogCategory', requiresLayout: false, anchor: 'blog_listing' },
  'blog-categories': { path: '/blog/categories', requiresLayout: false, anchor: 'blog_category_list' },
  'blog-author': { record: 'blogAuthor', requiresLayout: false, anchor: 'blog_author' },
  'blog-post': { record: 'blogPost', requiresLayout: false, anchor: 'article', anchorFirst: true },
  // Inside an article's text, where a section cannot be a neighbour of the anchor.
  'blog-post-middle': { record: 'blogPost', requiresLayout: false },
  'offers': { path: '/offers', requiresLayout: false, anchor: 'offers_listing' },
  'gift-cards': { path: '/gift-cards', requiresLayout: false, anchor: 'gift_card_purchase', noindex: true },
  'loyalty-program': { path: '/loyalty-program', requiresLayout: false, anchor: 'loyalty_programme' },
  'content-page': { record: 'contentPage', requiresLayout: false, anchor: 'content_text', anchorFirst: true },
  'message': {
    preview: '/newsletter/confirm/preview',
    requiresLayout: false,
    anchor: 'message_result',
    anchorFirst: true,
    anchorLeads: true,
    // Its address holds a key: only sections that show the store's own words and
    // promises, none that loads another site, reads who is there or asks for more.
    accepts: PRIVATE_PAGE_SECTIONS,
  },
  // The page of whoever holds the cart: the same short list, and the products
  // suggested with it.
  'cart': {
    ...privatePage('cart', 'cart_main'),
    accepts: [...PRIVATE_PAGE_SECTIONS, 'product_suggestions'],
    standard: ['cart_main', 'product_suggestions'],
  },
  // The checkout, inside the frame its design has for it, and the page after an
  // order; what the law asks beside an order is the checkout's own. The cart
  // stands still while an order is made of it: another line, or the account's
  // lines that a sign-in brings to a guest's favourite, is another order to Django,
  // so a second try would no longer be answered with the first (`orderFingerprint`).
  // After the order a new cart is a new purchase, and the confirmation refuses nothing.
  'checkout': { ...privatePage('checkout', 'checkout_main'), refusesActions: ['addToCart', 'addToFavourites'] },
  'checkout-success': privatePage('checkout-success', 'order_confirmation'),
  // The pages of the customer's account, inside its frame: the overview, and the
  // one template of all the others, each of which is drawn as it is.
  'account': privatePage('account', 'account_overview'),
  'account-page': privatePage('account-page', 'account_page'),
  // The pages a customer signs in on, and those that make an account, inside
  // the frame their design has for them; the form is the page's own.
  'sign-in': privatePage('sign-in', 'auth_form'),
  'sign-up': privatePage('sign-up', 'auth_form'),
  'not-found': { preview: '/not-found', requiresLayout: false, anchor: 'not_found', anchorFirst: true },
  'contact': { path: '/contact', requiresLayout: false, anchor: 'contact_form' },
  'feedback': { path: '/feedback', requiresLayout: false, anchor: 'feedback_form', noindex: true },
  'withdrawal': { path: '/withdrawal', requiresLayout: false, anchor: 'withdrawal_form', noindex: true },
  'about': { path: '/about', requiresLayout: true },
  'vision': { path: '/vision', requiresLayout: true },
  'what-is-microlearning': { path: '/what-is-microlearning', requiresLayout: true, designs: ['webside'] },
  'why-microlearning': { path: '/why-microlearning', requiresLayout: true, designs: ['webside'] },
} as const satisfies Readonly<Record<string, LayoutTemplate>>

export type StaticLayoutPageType = keyof typeof STATIC_LAYOUT_ROUTES

/** The templates whose pages are drawn as they are, with the store's sections below them (`Storefront/FramedPage.vue`): in a frame of their design, or on their own (the order confirmation). */
export type FramedPageType = 'checkout' | 'checkout-success' | 'account' | 'account-page' | 'sign-in' | 'sign-up'

/** The page types whose working part is a section (`StaticLayoutRoute.anchor`). */
export type AnchoredPageType = { [P in StaticLayoutPageType]: (typeof STATIC_LAYOUT_ROUTES)[P] extends { anchor: string } ? P : never }[StaticLayoutPageType]

/** Those one body draws from their sections alone (`Storefront/TemplatePage.vue`); the body of any other loads what its anchor shows. */
export type TemplatePageType = Exclude<{ [P in AnchoredPageType]: (typeof STATIC_LAYOUT_ROUTES)[P] extends { path: string } ? P : never }[AnchoredPageType], 'products' | 'search' | 'blog' | 'blog-categories' | 'offers' | 'gift-cards' | 'loyalty-program'>

/** The anchor of each page type that has one, by page type. */
export const PAGE_ANCHORS = Object.fromEntries(Object.entries(STATIC_LAYOUT_ROUTES).flatMap(([pageType, route]) =>
  'anchor' in route ? [[pageType, route.anchor]] : [])) as Readonly<Record<AnchoredPageType, string>>

const ANCHOR_TYPES: ReadonlySet<string> = new Set(Object.values(PAGE_ANCHORS))

/**
 * The sections of a page with an anchor for a store that never saved it, by
 * block type and in order, as `design` (a tenant schema) has them.
 */
export function standardPageTypes(pageType: AnchoredPageType, design?: string | null): readonly string[] {
  const route: LayoutTemplate = STATIC_LAYOUT_ROUTES[pageType]
  const named = 'record' in route
    ? (design && route.standardIn?.[design]) || route.standard
    : 'preview' in route ? route.standard : undefined
  return named ?? [PAGE_ANCHORS[pageType]]
}

/** The page types that open with their anchor (`anchorFirst`), which the catalogue tells Django. */
export const ANCHOR_FIRST_PAGES: readonly AnchoredPageType[] = (Object.keys(PAGE_ANCHORS) as AnchoredPageType[])
  .filter(pageType => 'anchorFirst' in STATIC_LAYOUT_ROUTES[pageType])

/** Where a page draws its anchor when the store's sections hold none: before them (`ANCHOR_FIRST_PAGES`), else after them. */
export function anchorOpensPage(anchor: string): boolean {
  return ANCHOR_FIRST_PAGES.some(pageType => PAGE_ANCHORS[pageType] === anchor)
}

const LEADING_ANCHORS: ReadonlySet<string> = new Set((Object.keys(PAGE_ANCHORS) as AnchoredPageType[])
  .filter(pageType => 'anchorLeads' in STATIC_LAYOUT_ROUTES[pageType]).map(pageType => PAGE_ANCHORS[pageType]))

/** Whether an anchor stays above every section of the store (`OutletLayoutTemplate.anchorLeads`). */
export function anchorLeadsPage(anchor: string): boolean {
  return LEADING_ANCHORS.has(anchor)
}

/** The only sections a page type takes besides its anchor (`OutletLayoutTemplate.accepts`), or `undefined` for one that takes any. */
export function layoutAccepts(pageType: string): readonly string[] | undefined {
  if (!isStaticLayoutPageType(pageType)) return undefined
  const route: LayoutTemplate = STATIC_LAYOUT_ROUTES[pageType]
  return 'accepts' in route ? route.accepts : undefined
}

/** The actions some template refuses, as they are written there. */
type RefusedAction = Extract<(typeof STATIC_LAYOUT_ROUTES)[StaticLayoutPageType], { refusesActions: readonly string[] }>['refusesActions'][number]

/** What no button of the store does on a page type (`OutletLayoutTemplate.refusesActions`). */
export function layoutRefusesActions(pageType: string): readonly RefusedAction[] {
  if (!isStaticLayoutPageType(pageType)) return []
  const route = STATIC_LAYOUT_ROUTES[pageType]
  return 'refusesActions' in route ? route.refusesActions : []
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
    const { designs }: LayoutTemplate = STATIC_LAYOUT_ROUTES[pageType]
    return design === undefined || designs === undefined || designs.includes(design)
  })
}

export function isStaticLayoutPageType(pageType: string): pageType is StaticLayoutPageType {
  return Object.hasOwn(STATIC_LAYOUT_ROUTES, pageType)
}

/** The kind of record whose every page draws a page type's layout (`RecordLayoutTemplate`), if it is such a template. */
export function layoutRecordKind(pageType: string): LayoutRecordKind | undefined {
  if (!isStaticLayoutPageType(pageType)) return undefined
  const route: LayoutTemplate = STATIC_LAYOUT_ROUTES[pageType]
  return 'record' in route ? route.record : undefined
}

/** The address the editor previews a page type at that has none a link can name (`OutletLayoutTemplate.preview`), or `undefined` for any other. */
export function layoutOutletPreview(pageType: string): `/${string}` | undefined {
  if (!isStaticLayoutPageType(pageType)) return undefined
  const route: LayoutTemplate = STATIC_LAYOUT_ROUTES[pageType]
  return 'preview' in route ? route.preview : undefined
}

/**
 * The route that renders a page type's layout by itself, or `undefined` for
 * a template the page of every record draws and for one no link can name,
 * which have none.
 */
export function staticLayoutPath(pageType: StaticLayoutPageType): `/${string}` | undefined {
  const route: LayoutTemplate = STATIC_LAYOUT_ROUTES[pageType]
  return 'path' in route ? route.path : undefined
}

/**
 * Where a link to a page type leads (a builder link, `/<pageType>` asked
 * for by name): the route that renders it, and for a template the page of
 * every record draws, the page that lists them. `undefined` where there is no
 * such page: a text of the store, a message, an address nobody serves.
 */
export function staticLayoutAddress(pageType: StaticLayoutPageType): `/${string}` | undefined {
  const route: LayoutTemplate = STATIC_LAYOUT_ROUTES[pageType]
  if ('path' in route) return route.path
  return 'record' in route && route.record !== 'contentPage' ? RECORD_LISTS[route.record] : undefined
}

/** Whether a page answers a search (`StaticLayoutRoute.answersSearch`). */
export function layoutAnswersSearch(pageType: string): boolean {
  return isStaticLayoutPageType(pageType) && 'answersSearch' in STATIC_LAYOUT_ROUTES[pageType]
}

/** Whether search engines may index the page type's static route (`StaticLayoutRoute.noindex`). */
export function staticLayoutIndexed(pageType: StaticLayoutPageType): boolean {
  const route: LayoutTemplate = STATIC_LAYOUT_ROUTES[pageType]
  return 'path' in route && !route.noindex
}
