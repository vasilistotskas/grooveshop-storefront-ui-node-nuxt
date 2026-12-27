import type { StoreFeatureName } from '../utils/storeFeature'

/** What a catalogue entry can be: a section of a page, or a block inside a section or another block. */
export const BLOCK_KINDS = ['section', 'block'] as const

/**
 * What a setting that names another record refers to; Django checks the record exists.
 * A `topic` is a newsletter of the store (a newsletter band's `topic`): Django
 * refuses to publish one that is gone, inactive or no newsletter. A
 * `promotion` is one of the store's public offers (a button that copies its
 * code): Django refuses to publish one that ended, is not listed or has no code.
 */
export const BLOCK_REF_KINDS = ['product', 'category', 'blogCategory', 'blogPost', 'page', 'contentPage', 'topic', 'media', 'promotion'] as const

/** The records a link may point at: the reference kinds that have a page of their own. */
export const LINK_REF_KINDS = ['product', 'category', 'blogCategory', 'blogPost', 'page', 'contentPage'] as const

/**
 * The records the editor's record picker finds (Django's `PICKER_KINDS`): what
 * a link may point at, and a newsletter topic, which only a setting of its kind
 * names and Django's link search offers only when asked for by name
 * (`kinds=topic`). A media id has a picker of its own (`Builder/MediaField`).
 */
export const PICKER_REF_KINDS = [...LINK_REF_KINDS, 'topic'] as const

/**
 * How deep a document nests: a section is level 1, a block inside it 2, and so
 * on, for a card in a tab of a layout with room to spare. Django enforces the
 * same cap on save (`BUILDER_MAX_DEPTH`).
 */
export const BUILDER_MAX_NODE_DEPTH = 8

/** A section or block id in a document (and a key of its `sections` / `blocks` maps). */
export const BUILDER_NODE_ID_PATTERN = /^[\w-]{1,64}$/

/**
 * A static part's slot (`BlockConfig.static`): a camelCase name, the prop its
 * section receives it as, short enough that the part's id (`staticChildId`)
 * keeps a UUID parent, or the hash a longer parent id gives, within
 * `BUILDER_NODE_ID_PATTERN`'s 64 characters. Django refuses any other
 * (`storefront.STATIC_SLOT`).
 */
export const BUILDER_STATIC_SLOT_PATTERN = /^[a-z][A-Za-z0-9]{0,26}$/

/** A block's type name: lower snake case. */
export const BLOCK_TYPE_PATTERN = /^[a-z][a-z0-9_]*$/

/** A design as a block names it (`editor.designSettings`): a tenant schema, the key the component registry's `<type>@<design>` variants use. */
export const BUILDER_DESIGN_PATTERN = /^[A-Za-z_]\w{0,62}$/

/** A node's `type`: `<block type>@<version>`. */
export const VERSIONED_BLOCK_TYPE_PATTERN = /^([a-z][a-z0-9_]*)@([1-9]\d*)$/

/** The kinds of document: a page or a template of pages, the theme, a section group (header, footer). */
export const BUILDER_DOCUMENT_KINDS = ['page', 'template', 'theme', 'group'] as const

/** The node id the translation overlay uses for a document's own (root) settings. */
export const BUILDER_DOCUMENT_NODE_ID = '@document'

/** The longest heading a page's `heading` root setting holds: a page title, not a paragraph. */
export const BUILDER_PAGE_HEADING_MAX_LENGTH = 120

/**
 * The documents whose body draws the store's name as the page's h1 when no
 * section owns one (`Home.vue`, both designs): the ones the `heading` root
 * setting has a place on, so the editor offers it there only.
 */
export const BUILDER_HEADING_DOCUMENTS: ReadonlySet<string> = new Set(['template:home'])

/**
 * The routes a link may name, besides a record: the storefront's public
 * pages, the withdrawal function's and the two entrances of an account. Each
 * answers on every store and points at no record, so a link to one cannot go
 * stale.
 */
export const LINK_ROUTES = ['/', '/products', '/blog', '/contact', '/offers', '/gift-cards', '/loyalty-program', '/feedback', '/withdrawal', '/account/login', '/account/signup'] as const

/**
 * The colour scheme a band can be held in: `light` or `dark` in both of the
 * page's colour modes (Nuxt UI's `.light` / `.dark` class on the band, which
 * the stylesheets and the store's theme write for a part of the page). A band
 * with none follows the page: that is the setting left empty, so there is no
 * third value saying the same thing.
 */
export const SECTION_COLOR_SCHEMES = ['light', 'dark'] as const

/** What stands in a feature's seal in place of its icon (`PageSection/Seal`): the first letter of its title, or its number. */
export const FEATURE_MARKERS = ['letter', 'number'] as const

/** The record kinds a link names by id, whose address needs the record's current slug (`GET builder/link-targets`). */
export const LINK_SLUG_KINDS = ['product', 'category', 'blogPost', 'blogCategory'] as const

/** The most ids of one kind `GET builder/link-targets` answers in one call (Django refuses more). */
export const LINK_TARGETS_MAX_IDS = 100

/** The JSON Schema keyword that marks a link setting in a block's schema; `defineBlock` lists the marked ones as `linkRefs`. */
export const LINK_SCHEMA_MARKER = 'x-builder-link'

/**
 * What a section's button can do besides following a link: a closed set, each
 * done in one place (its component of `PageSection/Action/`, which
 * `PageSection/Button` runs). Each names one target, the
 * setting of the action that says what it acts on (`builderField.action`).
 */
export const BUILDER_ACTION_TARGETS = {
  addToCart: 'product',
  addToFavourites: 'product',
  copyCode: 'promotion',
  openWindow: 'window',
} as const

/** The store features an action needs, its target's included: with one off it is taken out before anything is read for it, and the editor does not offer it. */
export const BUILDER_ACTION_FEATURES = {
  addToCart: ['cart', 'catalogue'],
  addToFavourites: ['favourites', 'catalogue'],
  copyCode: ['promotions'],
  openWindow: [],
} as const satisfies Record<keyof typeof BUILDER_ACTION_TARGETS, readonly StoreFeatureName[]>

/** The JSON Schema keyword that marks an action setting (`builderField.action`) in a block's schema; `defineBlock` lists the marked ones as `actions`. */
export const ACTION_SCHEMA_MARKER = 'x-builder-action'

/**
 * The JSON Schema keyword that marks a setting that names another node of the
 * same document by its id. Its value lists the block types that node may be.
 */
export const NODE_SCHEMA_MARKER = 'x-builder-node'

/**
 * The JSON Schema keyword that marks a data setting (`builderField.ref`,
 * `builderField.query`) in a block's schema. Its value is the declaration
 * (`DataDeclaration`); `defineBlock` lists the marked settings as `data`.
 */
export const DATA_SCHEMA_MARKER = 'x-builder-data'

/** What a `query` data setting reads: the record lists the storefront can resolve for a page. */
export const DATA_SOURCES = ['product', 'blogPost', 'category', 'blogCategory', 'promotion'] as const

/**
 * The store feature without which Django serves no record or list of a kind:
 * `IsCatalogueEnabled` on products and categories, `IsBlogEnabled` on posts
 * and blog categories, `IsPromotionsEnabled` on the offers. A page of a store
 * with the feature off does not ask (Django would refuse, and a refused read is
 * never cached, so every render would ask again): the setting resolves as a
 * record that is gone or a list that matches nothing. A block that IS that
 * feature is left out of the document before (`defineBlock`'s `feature`); this
 * is for the settings of a block that is not (a hero's product). Media is the
 * page builder's own and needs none.
 */
export const DATA_FEATURES = {
  product: 'catalogue',
  category: 'catalogue',
  blogPost: 'blog',
  blogCategory: 'blog',
  promotion: 'promotions',
  media: null,
} as const satisfies Record<(typeof DATA_RECORD_KINDS)[number] | (typeof DATA_SOURCES)[number], StoreFeatureName | null>

/** The records a page can resolve by id: a `ref` of one of these, or a hand-picked list of its source, is read from the list endpoint of the same name (a `media` ref, from the media library's resolve endpoint; a `promotion` ref, from the store's public offers). */
export const DATA_RECORD_KINDS = ['product', 'blogPost', 'category', 'blogCategory', 'media', 'promotion'] as const

/** What a data setting does when the page has nothing to show for it: leave its node out, or hand the component an empty status. */
export const DATA_MISSING = ['hide', 'empty'] as const

/** The caps a descriptor lives under. Django enforces the same numbers from the catalogue's JSON Schema. */
export const DATA_LIMITS = {
  /** Most records one hand-picked list names. */
  maxPickedIds: 24,
  /** Most ids one filter (categories, brands, tags) names. */
  maxFilterIds: 5,
  /** Most records one query returns. */
  maxQueryLimit: 24,
  /** Most distinct lists one document reads: each is a call to Django on every page render. */
  maxQueriesPerDocument: 12,
} as const

/** How a list of products may be ordered: each is a field the product list's `ordering_fields` declares. */
export const PRODUCT_ORDERINGS = ['newest', 'mostViewed', 'mostLiked', 'topRated', 'discounted', 'priceAsc', 'priceDesc'] as const

/**
 * How a list of products treats stock: `inStockFirst` puts the products that
 * can be bought ahead of the rest (the API's `availabilityPriority`),
 * `inStockOnly` leaves the rest out (the API's `inStock`). A descriptor
 * without the key is the list as ordered, which no value names: a choice never
 * holds what leaving it out draws.
 */
export const PRODUCT_STOCK_MODES = ['inStockFirst', 'inStockOnly'] as const

/** How a list of blog posts may be ordered. */
export const BLOG_POST_ORDERINGS = ['newest', 'mostViewed'] as const

/** Most records one list read of Django returns (`src/core/pagination/page_number.py: max_page_size`); a read of more ids is split. */
export const DATA_MAX_PAGE_SIZE = 100

/** Most asset ids one `GET builder/media/resolve` answers (Django's `BUILDER_MEDIA_RESOLVE_MAX_IDS`, which refuses more); a read of more ids is split. */
export const DATA_MEDIA_MAX_IDS = 100

/** How long a page's data (a list or a set of records) is served from the server's cache. Short on purpose: it holds prices. */
export const DATA_CACHE_SECONDS = 60

/** How long a private page waits for the store's sections below its working part, in milliseconds: past it, it stays without them. */
export const PRIVATE_SECTIONS_WITHIN_MS = 1000

/** How long the sections of a private page wait for each other to be drawn together, in milliseconds: past it, each is drawn as it comes. */
export const PRIVATE_SECTIONS_TOGETHER_MS = 5000

/** What the keys of a page's sections begin with in the app's data (`useBuilderSections`): a form that changed while it was filled in reads them again. */
export const BUILDER_PAGE_DATA = 'builder-page-'

/** The same of the store's menus and the sections around its header and footer (`useNavigation`), where a form may stand too. */
export const BUILDER_NAVIGATION_DATA = 'builder-navigation-'

/**
 * What a visitor typed in the forms of the store's pages and has not sent yet
 * (`useStoreForm`), by document and form: memory of the tab, cleared with the
 * session of whoever signs out.
 */
export const STORE_FORMS_STATE = 'store-forms-unsent'

/** The storefront's own refusal of an answer (409): one customer typed it, and another is signed in by now. */
export const FORM_OTHER_CUSTOMER = 'form_other_customer'
