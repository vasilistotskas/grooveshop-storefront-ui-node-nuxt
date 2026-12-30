/**
 * A builder document's key, as Django names them (`src/builder/models.py`,
 * `_KEY_PATTERNS`): the theme, a section group, a template of a page type,
 * or a page the store made.
 */
export const BUILDER_DOCUMENT_KEY_PATTERN = /^(?:theme|(?:group|template|page):[a-z0-9][a-z0-9_-]{0,63})$/

/** Django's largest page of a list (`src/core/pagination/page_number.py`, `max_page_size`). */
export const BUILDER_DOCUMENTS_PAGE_SIZE = 100

/** The document the editor opens on when the address names none: the home page's template. */
export const BUILDER_EDITOR_HOME_DOCUMENT = 'template:home'

/**
 * The section groups the editor shows around every page, in the order the
 * storefront draws them, and the block `groups` name each one takes.
 */
export const BUILDER_EDITOR_GROUPS = ['header', 'mobile', 'footer'] as const

/** The groups drawn below the page's own sections; the others are above them. */
export const BUILDER_EDITOR_GROUPS_BELOW_PAGE: readonly (typeof BUILDER_EDITOR_GROUPS)[number][] = ['footer']

/** The outline pane's width in CSS pixels: what it opens at, and how far it may be dragged. */
export const BUILDER_OUTLINE_PANE = { min: 240, default: 280, max: 420 } as const

/**
 * The widths the preview is drawn at, in CSS pixels; `full` fills the pane.
 * Phone and tablet are the narrowest common viewports of each class, so a
 * layout that holds there holds above.
 */
export const BUILDER_PREVIEW_DEVICES = {
  phone: 360,
  tablet: 768,
  desktop: 1280,
  full: null,
} as const satisfies Record<string, number | null>

/** The address-bar parameters the editor keeps its view in, so a reload or Back restores it. */
export const BUILDER_EDITOR_QUERY = {
  document: 'doc',
  node: 'node',
  locale: 'locale',
  device: 'device',
  panel: 'panel',
} as const

/** The store's theme document: one per store, its root settings only (`zThemeSettings`). */
export const BUILDER_THEME_DOCUMENT = 'theme'

/** The panels the editor's settings pane shows instead of a node's settings: the theme, the open page's own settings, and the store's brand voice. */
export const BUILDER_EDITOR_PANELS = ['theme', 'page', 'brand-voice'] as const
export type BuilderEditorPanel = (typeof BUILDER_EDITOR_PANELS)[number]

/** The groups of sections in the editor's library, in the order it shows them; each section block names one (`editor.category`). */
export const BUILDER_BLOCK_CATEGORIES = ['hero', 'products', 'content', 'trust', 'blog', 'store', 'layout', 'navigation'] as const

/** The preset the library inserts when a block is added: every block the library offers has one (`presets`). */
export const BUILDER_DEFAULT_PRESET = 'default'

/**
 * Where a share-preview link opens, without a locale prefix, followed by the
 * link's token (`app/pages/_builder-preview/[token].vue`): a store page drawn
 * from the drafts frozen in the link, for someone without an account.
 */
export const BUILDER_SHARE_ROUTE = '/_builder/preview'

/** The query parameter of a share link that names the page of the link to draw (a slug); opened, the link moves it into its path. */
export const BUILDER_SHARE_PAGE_QUERY = 'page'

/**
 * Where the editor previews the private pages (`PRIVATE_PAGES`), without a
 * locale prefix, followed by the page's key: each is an `alias` of the real
 * page's file (`app/pages/cart/index.vue`).
 */
export const BUILDER_PRIVATE_ROUTE = '/_builder/template'

/** The query that names the state a private page is previewed in (`privatePreviewState`). */
export const BUILDER_PRIVATE_STATE_QUERY = 'state'

/** The editor's route, without a locale prefix (`app/pages/_builder.vue`; Django's admin sends staff here). */
export const BUILDER_EDITOR_ROUTE = '/_builder'

/** How long the editor waits after the last change before it saves the working copy, in milliseconds. */
export const BUILDER_AUTOSAVE_DELAY_MS = 1000

/**
 * The waits between attempts when a save got no answer or a 5xx, in
 * milliseconds. After the last one the editor stops and offers to try again.
 */
export const BUILDER_AUTOSAVE_RETRY_MS = [2000, 5000, 15000, 30000] as const

/**
 * How long a save waits for the store's answer, in milliseconds. A save with
 * no answer by then is taken as unanswered (tried again after
 * `BUILDER_AUTOSAVE_RETRY_MS`, then offered to try again), never left
 * "saving" with every later change queued behind it.
 */
export const BUILDER_SAVE_TIMEOUT_MS = 20_000

/** The most steps undo walks back in one editing session. */
export const BUILDER_HISTORY_LIMIT = 100

/** How long before the staff session ends the editor warns, in milliseconds (the token is never renewed). */
export const BUILDER_SESSION_WARNING_MS = 10 * 60 * 1000

/** The prefix of the browser storage key that keeps unsaved changes when a save could not be made. */
export const BUILDER_RECOVERY_STORAGE_PREFIX = 'builder-recovery'

/** A text setting that may hold this many characters or more is edited in a textarea, not a single line. */
export const BUILDER_TEXTAREA_MIN_LENGTH = 300

/** A choice of this many options or fewer is drawn as buttons side by side; more, as a menu. */
export const BUILDER_SEGMENTED_CHOICE_MAX = 3

/** Typing into one setting within this many milliseconds is one step of the undo history. */
export const BUILDER_HISTORY_COALESCE_MS = 1000

/** The settings pane's width in CSS pixels: what it opens at, and how far it may be dragged. */
export const BUILDER_SETTINGS_PANE = { min: 300, default: 340, max: 480 } as const

/**
 * The query parameter that marks a request for a store page as the editor's
 * preview (its canvas): only such a request, from a live staff session, may
 * be framed, and only by the store's own pages (`builderFraming`).
 * Every response to it is private (`server/utils/edgeCache.ts`).
 */
export const BUILDER_CANVAS_QUERY = 'builder-canvas'

/** The name the editor and its canvas tag their messages with (`shared/schemas/builderCanvas.ts`). */
export const BUILDER_CANVAS_CHANNEL = 'grooveshop-builder-canvas'

/** How long the canvas waits after the last change it was sent before it asks for a new preview, in milliseconds. */
export const BUILDER_CANVAS_PREVIEW_DELAY_MS = 300

/** The selected section's toolbar over the preview, in CSS pixels: its size, and its distance from the section and the pane's edges. */
export const BUILDER_CANVAS_TOOLBAR = { width: 264, height: 80, gap: 8 } as const

/** The side of the square around the place last pressed on the canvas that the toolbar keeps off, in CSS pixels: the second press of a double click may land a little beside the first. */
export const BUILDER_CANVAS_PRESS_SIZE = 24

/** Where across the canvas, as shares of its width, it looks for a header pinned to the top of the viewport. */
export const BUILDER_CANVAS_PINNED_SAMPLES = [0.05, 0.5, 0.95] as const

/** The attribute the canvas marks each drawn node's element with: its node id. */
export const BUILDER_CANVAS_NODE_ATTRIBUTE = 'data-builder-node'

/**
 * The attribute the canvas marks the element of a Nuxt UI list that draws its
 * own items with (an accordion, a timeline): the node ids of its items,
 * space-separated, in order. Each direct child of the element is the item of
 * the id at its position.
 */
export const BUILDER_CANVAS_ITEMS_ATTRIBUTE = 'data-builder-items'

/**
 * The attribute the canvas marks the element that draws a text setting with:
 * the setting's JSON pointer (`/heading`) in the node marked around it, or on
 * the same element. A text is typed over there (`app/builder/canvas/textEdit.ts`).
 */
export const BUILDER_CANVAS_TEXT_ATTRIBUTE = 'data-builder-text'

/**
 * The attribute that names the node of a text drawn outside what the canvas
 * marks as that node (the name over a progress bar). A press on the text picks
 * the node; the node is still outlined where its own mark is.
 */
export const BUILDER_CANVAS_TEXT_NODE_ATTRIBUTE = 'data-builder-text-node'

/** The attribute the canvas gives the box a text is being typed in, for as long as it is. */
export const BUILDER_CANVAS_EDITED_ATTRIBUTE = 'data-builder-edited'

/** How long the canvas waits after the last key before it sends the text typed so far, in milliseconds. */
export const BUILDER_CANVAS_EDIT_PAUSE_MS = 500

/** The attribute that marks the closing button of a window open on the canvas: nothing of the editor's is drawn over it. */
export const BUILDER_CANVAS_CLOSE_ATTRIBUTE = 'data-builder-close'

/** The key of the state that holds what the canvas or a share link draws in place of the published store (`useBuilderCanvasPreview`). */
export const BUILDER_CANVAS_PREVIEW_STATE = 'builder-canvas-preview'

/** The state that holds the node picked in the editor, on the canvas (`useBuilderCanvasSelection`). */
export const BUILDER_CANVAS_SELECTION_STATE = 'builder-canvas-selection'

/**
 * The most working copies one preview asks for: the page shown and the
 * section groups drawn around it (`BUILDER_EDITOR_GROUPS`).
 */
export const BUILDER_PREVIEW_MAX_DOCUMENTS = 1 + BUILDER_EDITOR_GROUPS.length

/** How long a row of the outline takes to slide into its new place while one is dragged, in milliseconds (none for reduced motion). */
export const BUILDER_OUTLINE_DRAG_ANIMATION_MS = 150

/** How long a record picker waits after the last key typed before it searches, in milliseconds. */
export const BUILDER_LINK_SEARCH_DELAY_MS = 250

/** The heading levels the rich-text editor offers: under the section's own title, which is the band's heading. */
export const BUILDER_RICH_TEXT_HEADING_LEVELS = [2, 3, 4] as const

/**
 * How often the editor tells Django which documents it has open, in
 * milliseconds. A person lapses `BUILDER_PRESENCE_TTL_SECONDS` after their
 * last heartbeat (45 s by default), so this stays a third of it: one missed
 * beat does not make someone vanish for the others.
 */
export const BUILDER_PRESENCE_HEARTBEAT_MS = 15_000

/** How many versions one page of a document's history holds (Django's `max_page_size` is the ceiling). */
export const BUILDER_VERSIONS_PAGE_SIZE = 30

/** How many records a new rule lists until the merchant sets it (capped by the setting's own largest). */
export const BUILDER_QUERY_DEFAULT_LIMIT = 8

/** How many images the media picker shows on one page of the library. */
export const BUILDER_MEDIA_PAGE_SIZE = 24

/**
 * The `If-Match` revision that creates a document: Django's
 * `NEW_DOCUMENT_REVISION` (`builder.services`). A draft saved against it
 * makes the document, and is a 409 `revision_conflict` when one exists.
 */
export const BUILDER_NEW_DOCUMENT_REVISION = 0
