import type { ZodObject } from 'zod'

import type { BLOCK_KINDS, BLOCK_REF_KINDS, BUILDER_ACTION_TARGETS, BUILDER_DOCUMENT_KINDS, DATA_MISSING, DATA_RECORD_KINDS, DATA_SOURCES, LINK_REF_KINDS, LINK_ROUTES, LINK_SLUG_KINDS, PICKER_REF_KINDS, FEATURE_MARKERS, SECTION_COLOR_SCHEMES } from '../constants/builder'
import type { BlockUpgradeFailure } from '../builder/upgrade'
import type { StoreFeatureName } from '../utils/storeFeature'
import type { AnchoredPageType } from '../utils/staticLayoutRoutes'
import type { BUILDER_BLOCK_CATEGORIES } from '../constants/builderEditor'
import type { SupportedLocale } from '../../i18n/locales'

export type BlockKind = (typeof BLOCK_KINDS)[number]
export type BlockRefKind = (typeof BLOCK_REF_KINDS)[number]
export type BuilderDocumentKind = (typeof BUILDER_DOCUMENT_KINDS)[number]
export type LinkRefKind = (typeof LINK_REF_KINDS)[number]
export type PickerRefKind = (typeof PICKER_REF_KINDS)[number]
export type DataSource = (typeof DATA_SOURCES)[number]
export type DataRecordKind = (typeof DATA_RECORD_KINDS)[number]
export type DataMissing = (typeof DATA_MISSING)[number]
export type SectionColorScheme = (typeof SECTION_COLOR_SCHEMES)[number]
/** What a section's button can do besides following a link. */
export type BuilderActionKind = keyof typeof BUILDER_ACTION_TARGETS
export type FeatureMarker = (typeof FEATURE_MARKERS)[number]

/**
 * What a data setting is and what the page does without its data: a record
 * by id (`ref`) or a list described by a descriptor (`query`). The
 * catalogue states it per setting pointer (`data`).
 */
export type DataDeclaration
  = | { field: 'ref', kind: DataRecordKind, onMissing: DataMissing }
    | { field: 'query', source: DataSource, onEmpty: DataMissing, maxLimit: number }

/** A record a link points at: a numeric id for a product, category, blog post or blog category, a page type or a slug for a page or a content page. */
export type BuilderLinkRef
  = | { kind: Exclude<LinkRefKind, 'page' | 'contentPage'>, id: number }
    | { kind: 'page' | 'contentPage', id: string }

/** A record the editor's record picker finds: one a link may point at, or a newsletter topic by its numeric id. */
export type BuilderRecordRef = BuilderLinkRef | { kind: 'topic', id: number }

/** A link setting as a document stores it: where it goes, never a typed internal path. */
export type BuilderLink
  = | { href: string }
    | { route: (typeof LINK_ROUTES)[number] }
    | { ref: BuilderLinkRef }

/** A JSON pointer into a block's `settings`, e.g. `/title`. */
export type SettingsPointer = `/${string}`

// ── The document ───────────────────────────────────────────────────

/**
 * A section of a page, or a block inside one. `settings` is the block's
 * own data; `blocks` and `blockOrder` hold its children (the map is the
 * data, the order is the layout).
 */
export interface BuilderNode {
  /** `<block type>@<version>`. */
  type: string
  disabled?: boolean
  settings: Record<string, unknown>
  blocks?: Record<string, BuilderNode>
  blockOrder?: string[]
}

/** A node without its type: what an upgrade function reads and returns. */
export type BuilderNodeBody = Omit<BuilderNode, 'type'>

/** One page, template, section group or the theme: the sections by id, and their order. */
export interface BuilderDocument {
  /** The document's own settings (a page's SEO), when its kind has any. */
  settings?: Record<string, unknown>
  sections: Record<string, BuilderNode>
  order: string[]
}

// ── The definition ─────────────────────────────────────────────────

/**
 * One step of an upgrade, as data: what `runUpgradeSteps` does here and Django
 * on what it stores (`src/builder/upgrade_steps.py`). Every place in the
 * settings is a JSON pointer (`/title`, `/prompt/title` inside an object
 * setting). A language's translations follow by themselves: what a language
 * reads is upgraded as the draft is (`upgradeNodeTranslations`).
 */
export type UpgradeStep
  /** The setting goes, whatever it holds. */
  = | { do: 'drop', at: SettingsPointer }
    /** The setting is called `to` now. Where both hold something, `to` stays. */
    | { do: 'rename', at: SettingsPointer, to: SettingsPointer }
    /** A choice's values, each to what it is called now, or to `null`: the setting goes, and its component's default is drawn. One not listed stays. */
    | { do: 'map', at: SettingsPointer, values: Readonly<Record<string, string | null>> }
    /** A setting the node does not have gets this value. */
    | { do: 'set', at: SettingsPointer, value: unknown }
    /**
     * The node gets a static part (`BlockConfig.static`) under its derived id: `type` is the part's block at the version current when the step was
     * written (`button@1`), and `settings` the node's settings each of its own takes, which leave the node. With `shownBy`, a boolean
     * setting of the node that leaves it too, the part is hidden unless that held `true`.
     */
    | { do: 'part', slot: string, type: string, settings: Readonly<Record<string, SettingsPointer>>, shownBy?: SettingsPointer }
    // What the first versions of a few blocks need, each a shape of its own.
    /** `icon` was free text. */
    | { do: 'icon' }
    /** A node this version's steps left with neither `image` nor `icon` gets this icon: its block refuses one without a mark. */
    | { do: 'mark', icon: string }
    /** `page`, `contentPage`, `route` or `href` is the one link setting `to`. */
    | { do: 'navLink' }
    /** `ordering`, `categoryId` and `pageSize` are the one list `products`; without them, what the component drew. */
    | { do: 'productRail', ordering: string, limit: number, most: number }
    /** `parentId` and `limit` are the one list `categories`. */
    | { do: 'productCategories', limit: number }
    /** The hero carousel's flat lists of pictures are slides. */
    | { do: 'artworks' }

/**
 * A step the generator of Nuxt UI's blocks leaves for a person. With `between`,
 * a setting (or a value of one, `at` ending in it) went and others of its kind
 * came. With `was` and `is`, the setting at `at` is drawn another way when it
 * is left out (`null`: the component says of none). `defineBlock` refuses
 * either, so nothing builds until it is a step or is deleted.
 */
export type UndecidedStep = { do: 'decide', at: string } & ({ between: readonly string[] } | { was: string | number | boolean | null, is: string | number | boolean | null })

export interface BlockLimits {
  /** Most children one node of this type holds. */
  maxBlocks?: number
  /** Most nodes of this type one template holds. */
  maxPerTemplate?: number
}

export interface BlockChildren {
  /** The types that may sit inside this one (each a `block`). */
  allowed: readonly string[]
  /** How many levels may nest below it, counted down from this node. */
  maxDepth?: number
}

/** A ready-made starting point the editor offers when adding this block. */
export interface BlockPreset {
  id: string
  settings?: Record<string, unknown>
  blocks?: ReadonlyArray<{ type: string, settings?: Record<string, unknown> }>
}

export interface BlockConfig<Schema extends ZodObject = ZodObject> {
  /** Lower snake case; the part of a node's `type` before the `@`. */
  type: string
  /** The version the schema describes; bumped by a breaking change. */
  version: number
  /**
   * What the block looks like and when to use it, in one or two English
   * sentences, written from its real template in every design. It travels in
   * the catalogue, so an agent that picks blocks by type reads it.
   */
  purpose: string
  /** Where it may sit: as a section of a page, or as a block inside another. */
  kinds: readonly [BlockKind, ...BlockKind[]]
  /** The settings: a closed object, converted to JSON Schema for the catalogue. */
  schema: Schema
  /** Settings a store may write per language (JSON pointers into `settings`). */
  translatable?: readonly SettingsPointer[]
  /** Settings that name another record, by pointer. */
  refs?: Readonly<Partial<Record<SettingsPointer, BlockRefKind>>>
  limits?: BlockLimits
  children?: BlockChildren
  /** Editor library groups it is listed in. */
  groups?: readonly string[]
  /** Templates it may be added to; none named means every one. */
  templates?: readonly string[]
  /**
   * The templates whose ANCHOR it is: the section that is the page's working
   * part, which the page draws exactly once whatever the store saved
   * (`withPageAnchor`). `defineBlock` derives `templates` and
   * `limits.maxPerTemplate` from it. It draws completely with no settings, and
   * needs no store feature: a block whose feature is off is left out of a page.
   */
  anchorOf?: readonly [AnchoredPageType, ...AnchoredPageType[]]
  /** The store feature that must be on for a store to use it. */
  feature?: StoreFeatureName
  /**
   * The designs that draw it, by the tenant schema the component registry keys
   * a variant by (`<type>@<design>`). None named means every design. A block
   * with a presentation in one design only is declared so: another store's
   * catalogue does not list it, so it is neither offered nor accepted there.
   */
  designs?: readonly string[]
  /** Still renders and upgrades, but the editor no longer offers it. */
  deprecated?: boolean
  /** `upgrade[n]` are the steps, in order, that turn a version `n` node into one for version `n + 1`: Django runs them too, from the catalogue. */
  upgrade?: Readonly<Record<number, readonly UpgradeStep[]>>
  presets?: readonly BlockPreset[]
  /**
   * How a section component gets its children: `childList[childType]` is the
   * list prop that receives that type's settings, in order (`parseDocument`
   * output to `sectionProps`). Every key is an allowed child.
   */
  childList?: Readonly<Record<string, string>>
  /**
   * Each item of a `childList` gets its place among its kind too (`place`,
   * hidden ones counted): for lists that answer each other by place, such as
   * the columns of a table and the texts of its rows.
   */
  childPlaces?: true
  /**
   * The prop that receives ALL of the block's children as one list, in order,
   * each as `{ type, part }`: its block type (without the version) and its
   * settings with its own `nodeId`, a list the component draws element by
   * element (`PageSection/ElementGroup`). For a block whose children are of
   * several types that interleave, which `childList` (one prop per type) would
   * split. A disabled child is left out, as in `childList`.
   */
  itemList?: string
  /**
   * The fixed parts of a section, by slot: `static[slot]` is the block type of
   * the one node in it, under the id `staticChildId(id, slot)`. A merchant may
   * hide a part (`disabled`), never remove, move or add one; what they may
   * add is `children.allowed`. The component receives a part's props as the
   * prop named by its slot (`sectionProps`), left out while it is hidden.
   */
  static?: Readonly<Record<string, string>>
  /** What only the editor reads: never part of the catalogue, so it changes nothing Django checks. */
  editor?: BlockEditorConfig
}

/** How the editor presents a block (`BlockConfig.editor`). */
export interface BlockEditorConfig {
  /**
   * What a block added from the library starts with beside its preset, by the
   * merchant's hand alone: a button leads to the products, so it is seen at
   * once. A part a section is given starts without it, since the section has
   * words and a link of its own for one left empty.
   */
  starts?: Readonly<Record<string, unknown>>
  /**
   * How many children of a type the block has a place for, where that is
   * fewer than it holds in all (a table's columns): the editor offers no
   * more, and says why (`blocks.<type>.most` of its labels).
   */
  most?: Readonly<Record<string, number>>
  /**
   * The settings the form keeps closed under "More settings": those few
   * merchants change. Each must be a setting of the schema (`defineBlock`
   * checks).
   */
  more?: readonly string[]
  /**
   * The text settings that name a node in the editor's outline, in order:
   * the first one with text wins ("New arrivals" rather than "Product
   * grid"). A node with none of them shows the block's name. Each must be
   * a setting of the schema, or the path of one inside it (`cells.c1`):
   * `defineBlock` checks.
   */
  title?: readonly string[]
  /** The group of the editor's library a section is listed under (`BUILDER_BLOCK_CATEGORIES`); a block that only sits inside another has none. */
  category?: (typeof BUILDER_BLOCK_CATEGORIES)[number]
  /**
   * The settings a design's own component draws, by design: the tenant
   * schema the component registry keys that component by (`<type>@<design>`,
   * `app/utils/componentRegistry.ts`). The settings form of a store of that
   * design offers these alone, since a setting its component does not read
   * changes nothing there (`builderSettingsFields`). A design not named here
   * draws every setting, as the platform's component does.
   *
   * Top-level settings of the schema, every required one among them, and the
   * static parts (`static`) by slot: a part left out is one the design does
   * not draw, which the editor's outline lists only while it holds a setting,
   * to be cleared (`builderPartDrawn`). `defineBlock` checks the names;
   * `test/unit/source-rules/block-design-settings.spec.ts` holds each list to
   * what its component reads.
   */
  designSettings?: Readonly<Record<string, readonly string[]>>
  /**
   * The settings a static part's form offers in every design, by static slot
   * (`static`): when a section holds a reusable element (such as `image`) but
   * does not draw every setting of that element (such as its `link`), naming
   * the drawn settings here keeps the unused ones out of that slot's form and
   * assistant asks (`builderSettingsFields`). A slot not listed offers every
   * setting of its element. `defineBlock` checks the slots and list shape;
   * `buildEditorBlocks` checks the names against the element's schema and
   * ensures no required setting is left out.
   */
  partSettings?: Readonly<Record<string, readonly string[]>>
}

/** What `defineBlock` returns: `BlockConfig` with every default filled in. */
export interface BlockDefinition<Schema extends ZodObject = ZodObject> extends BlockConfig<Schema> {
  translatable: readonly SettingsPointer[]
  refs: Readonly<Partial<Record<SettingsPointer, BlockRefKind>>>
  /** The link settings of the schema (`builderField.link()`), derived by `defineBlock`: Django checks the records they name. */
  linkRefs: readonly SettingsPointer[]
  /** Pointers of the action settings (`builderField.action`), read from the schema; not part of the catalogue, whose schema marks them. */
  actions: readonly SettingsPointer[]
  /** Pointers of the icon settings (`builderField.icon`), read from the schema, as `actions` are. */
  icons: readonly SettingsPointer[]
  /** The data settings of the schema (`builderField.ref`, `builderField.query`), derived by `defineBlock`. */
  data: Readonly<Record<SettingsPointer, DataDeclaration>>
  limits: BlockLimits
  children: BlockChildren
  childList: Readonly<Record<string, string>>
  static: Readonly<Record<string, string>>
  editor: BlockEditorConfig
}

// ── The catalogue ──────────────────────────────────────────────────

/** One block as `GET /api/builder/catalogue` serves it (the contract with Django). */
export interface CatalogueBlock {
  type: string
  version: number
  /** What the block looks like and when to use it (`BlockConfig.purpose`). */
  purpose: string
  /** The versions Django accepts in a save. */
  accepts: number[]
  /** The steps from each older version to the next, by that version, when it has any (`BlockConfig.upgrade`): Django runs them on what it stores. */
  upgrade?: Record<string, UpgradeStep[]>
  /** JSON Schema (draft 2020-12) of the settings object; closed. */
  schema: Record<string, unknown>
  translatable: string[]
  refs: Record<string, BlockRefKind>
  /** Pointers of the link settings: each value is a `{ href }`, a `{ route }` or a `{ ref: { kind, id } }` whose record Django checks. */
  linkRefs: string[]
  /** The data settings, by pointer, when the block has any: a `ref` names one record, a `query` stores a descriptor that Django validates against the schema. */
  data?: Record<string, DataDeclaration>
  limits: BlockLimits
  children: { allowed: string[], maxDepth?: number }
  /** The fixed parts by slot, when the block has any (`BlockConfig.static`). */
  static?: Record<string, string>
  kinds: BlockKind[]
  groups?: string[]
  templates?: string[]
  /** The templates that hold it exactly once, at the top level and shown (`BlockConfig.anchorOf`). */
  anchorOf?: string[]
  feature?: string
  /** The designs that draw it; absent for a block every design draws. */
  designs?: string[]
  deprecated?: boolean
}

/** The settings a kind of document carries at its root (a page's SEO), as the catalogue serves them. */
export interface CatalogueDocumentKind {
  /** JSON Schema (draft 2020-12) of the root settings object; closed. */
  schema: Record<string, unknown>
  /** Pointers into the root settings that may be written per language. */
  translatable: string[]
  /** Pointers of the root's link settings, as a block's `linkRefs`. */
  linkRefs: string[]
  /** The contrast its colours must keep; only the theme has any. Django enforces the `error` rules on publish. */
  contrast?: ContrastRule[]
  /** The root settings a new document of this kind starts with: the theme a new store of the design gets. */
  defaults?: Record<string, unknown>
  /** The shade of the primary scale the design paints its action colour with, per scheme; only the theme has it. */
  actionShades?: DocumentRoot['actionShades']
}

/** The caps a data setting lives under (`DATA_LIMITS`), stated to Django so it holds a document to the numbers the storefront reads with. */
export interface CatalogueDataLimits {
  maxPickedIds: number
  maxFilterIds: number
  maxQueryLimit: number
  maxQueriesPerDocument: number
}

/**
 * One static template's route facts as the catalogue states them to Django
 * (IndexNow and friends): where it is served, which store features must be
 * on (`src/tenant/features.py`, snake_case) and whether search engines may
 * index it.
 */
export interface CatalogueTemplateRoute {
  path: `/${string}`
  features: string[]
  indexed: boolean
}

export interface BlockCatalogue {
  hash: string
  blocks: CatalogueBlock[]
  dataLimits: CatalogueDataLimits
  /** Only the kinds that have root settings; any other accepts none. */
  documentKinds: Partial<Record<BuilderDocumentKind, CatalogueDocumentKind>>
  /**
   * The page types a static route of the storefront renders: a layout of one of
   * them is the document `template:<pageType>`, any other is the custom page
   * `page:<pageType>`. A block's `templates` names these.
   */
  templates: string[]
  /**
   * The `templates` no route renders by itself (`staticLayoutPath`), such
   * as the ones laid out on every blog post: a link cannot lead to one.
   */
  templatesWithoutAddress: string[]
  /**
   * Each template with an address of its own: its path, the store features it
   * needs (Django's snake_case names, `src/tenant/features.py`) and whether
   * search engines may index it. Templates in `templatesWithoutAddress` are
   * omitted.
   */
  templateRoutes: Record<string, CatalogueTemplateRoute>
  /**
   * The document of each template that holds an anchor, as a store that saved
   * none has it: what the page draws, and what an editor starts from.
   */
  templateDefaults: Record<string, BuilderDocument>
  /**
   * The templates with an anchor whose page opens with it: a document that
   * holds none gets it before its sections. On every other it goes after them.
   */
  templatesAnchorFirst: string[]
  /** The only sections a template takes besides its anchor, by block type; one it does not name takes every section allowed there. */
  templateAccepts: Record<string, string[]>
  /** The working part of each section group that has one, by block type: its document holds it exactly once, at the top level and shown. */
  groupAnchors: Record<string, string>
  /** The document of each of those groups, as a store that saved none has it. */
  groupDefaults: Record<string, BuilderDocument>
  /** The sections each of them takes besides those whose own `groups` name it; they stay a page's too. */
  groupAccepts: Record<string, string[]>
  /**
   * The first path segments no custom page can take (`RESERVED_SEGMENTS`): the
   * storefront's routes, its locales, the gateway's paths and every page type
   * a static route renders. A `page:<slug>` whose slug is neither one of the
   * `templates` nor a plain lowercase-kebab segment outside this list has no
   * address.
   */
  reservedSegments: string[]
  /**
   * The source of the regular expression a custom page's slug must match
   * whole (`CUSTOM_PAGE_SLUG_PATTERN`): it uses only syntax JavaScript and
   * Python share.
   */
  pageSlugPattern: string
  /**
   * The icons the stores use most (`BUILDER_ICONS`), as they save them, with
   * the name the editor gives it in each language: what a Django field
   * holding one icon outside a block (a blog category's) is validated
   * against and offers.
   */
  icons: CatalogueIcon[]
  /**
   * Every name an icon setting may hold, by icon set (`builderIconSets`):
   * `i-<set>-<name>` is an icon when `<name>` is listed under `<set>`. A
   * setting that holds one says `format: "builder-icon"` in its schema
   * (`BUILDER_ICON_FORMAT`), so the names are written once and not in
   * every schema.
   */
  iconSets: Readonly<Record<string, readonly string[]>>
  /**
   * The names among `iconSets` to offer nobody, by icon set
   * (`builderFormerIcons`): an older name with the current one it stands for,
   * a retired one with `null`. A page that holds one draws it still.
   */
  formerIcons: Readonly<Record<string, Readonly<Record<string, string | null>>>>
}

/** An icon's drawing, as @nuxt/icon takes it: what is inside its `<svg>`, and the box it is drawn in. */
export interface IconDrawing { body: string, width: number, height: number }

/** Icons' drawings by the name @nuxt/icon reads them by, `<set>:<name>`. */
export type IconDrawings = Record<string, IconDrawing>

/** An icon of the catalogue: its name as saved, and its label in every language. */
export interface CatalogueIcon {
  name: string
  labels: Record<SupportedLocale, string>
}

/** A pointer into the document's root settings, or a literal `#RRGGBB`. */
export type ContrastLiteral = SettingsPointer | `#${string}`

/**
 * A colour the document may leave unset: the one at `pointer`, or, where it
 * holds none, `fallback`, what the store's design paints then.
 */
export interface ContrastOptional {
  pointer: SettingsPointer
  fallback: ContrastLiteral
}

/** A colour a contrast rule names: one that is always there, or one the document may leave unset. */
export type ContrastColour = ContrastLiteral | ContrastOptional

/**
 * A colour as a stylesheet draws it mixed: `color-mix(in <space>, <mix>,
 * <toward> <percent>%)`, in OKLab unless it says sRGB, the result clipped to
 * sRGB and rounded to 8 bits (`mixOklab`, `mixToward`). Django computes the same (`builder.contrast`), held to the
 * same vectors (`test/fixtures/builder/contrast-cases.json`, `mixes`).
 */
export interface ContrastMix {
  mix: ContrastColour
  toward: ContrastColour
  percent: number
  space?: 'oklab' | 'srgb'
}

/** One side of a contrast rule: a colour, or a colour mixed as the page draws it. */
export type ContrastSide = ContrastColour | ContrastMix

/** A text written in every language the storefront serves. */
export type LocaleText = Readonly<Record<SupportedLocale, string>>

/**
 * A pair of colours that must stand apart, in WCAG 2.2 contrast: at least
 * `min`. An `error` stops a publish (Django, `insufficient_contrast`); a
 * `warning` is the editor's, with a Fix. Catalogue data, so Django needs
 * no theme knowledge beyond comparing two colours.
 *
 * `label` is what the rule is called, the one name the theme panel, the
 * Publish dialog and Django's refusal use; `fix` says what its Fix does.
 */
export interface ContrastRule {
  id: string
  foreground: ContrastSide
  background: ContrastSide
  min: number
  severity: 'error' | 'warning'
  label: LocaleText
  fix: LocaleText
}

/** What a kind of document may carry at its root: a Zod object, which of its settings are translatable, and the contrast its colours must keep. */
export interface DocumentRoot {
  schema: ZodObject
  translatable: readonly SettingsPointer[]
  contrast?: readonly ContrastRule[]
  /** The root settings a new document of this kind starts with; only the theme has them. */
  defaults?: Record<string, unknown>
  /** The shade of the primary scale a design paints its action colour with, per scheme (`themeActionShadesFor`); only the theme has it. */
  actionShades?: { light: string, dark: string }
}

// ── Reading a document ─────────────────────────────────────────────

/** Why `parseDocument` left a node out: the code is stable, `detail` says more. */
export type BuilderNodeSkipReason
  = | BlockUpgradeFailure
    | 'invalid_id'
    | 'invalid_node'
    | 'unknown_type'
    | 'wrong_kind'
    | 'not_allowed'
    | 'invalid_settings'
    | 'upgrade_failed'
    | 'feature_disabled'

/** A node `parseDocument` left out, and why. */
export interface BuilderNodeSkip {
  /** Node ids from the document's root (`hero/slide_2`), `@document` for its own settings, empty for the whole document. */
  path: string
  reason: BuilderNodeSkipReason
  detail?: string
}

/** What the store has published: the pages and content pages a menu or a link may point at. */
export interface PublishedTargets {
  /** Page types of the pages in the current release. */
  pages: ReadonlySet<string>
  /** Slugs of the published content pages. */
  contentPages: ReadonlySet<string>
}

/** A record kind a link names by id, whose address needs the record's current slug. */
export type LinkSlugKind = (typeof LINK_SLUG_KINDS)[number]

/** What `resolveLinks` needs to turn a record into its address. */
export interface LinkTargets {
  /** Current slug of each product, category, blog post and blog category the page names. */
  slugs: Readonly<Record<LinkSlugKind, ReadonlyMap<number, string>>>
  published: PublishedTargets
  /** The paths the store's switched-off features take away (`blockedFeaturePaths`): a link that lands on one leads to a 404. */
  blocked: ReadonlySet<string>
}

// ── The rendered page ──────────────────────────────────────────────

/** One section of a page as the renderer takes it: its block type and the props its component gets (`sectionProps`). */
export interface BuilderSection {
  id: string
  /** The block type, without its version: the section component's key in the registry. */
  componentType: string
  props: Record<string, unknown>
  /** What Django knows of the videos the page's texts embed, for the rich text a section draws. */
  embeddedVideos: readonly EmbeddedVideo[]
  /** For a section with a form, on a published page alone. */
  formSource?: BuilderFormSource
}

/** The published document a form is drawn from: Django checks an answer against the form as this version has it. */
export interface BuilderFormSource {
  document: string
  version: number
}

/** A published page, parsed and resolved for one language. */
export interface BuilderPage {
  /** The page's own settings: its SEO copy, in the page's language. */
  settings?: Record<string, unknown>
  /** The data of a section could not be read, so the page is drawn without it: a page no cache may keep. */
  readFailed?: true
  /** The icons its sections draw that the app does not hold (`resolveIcons`); left out when there are none. */
  icons?: IconDrawings
  sections: BuilderSection[]
}

/**
 * What `GET /api/builder/pages/<key>` answers. `page` is `null` when the
 * release has no page or template of that key: the normal state of a page
 * type a store has not built, travelling inside an object so the absent
 * state is data a cache can hold (a bare `null` is a 204, and a thrown 404
 * is never cached).
 */
export interface BuilderPageResponse {
  page: BuilderPage | null
}
