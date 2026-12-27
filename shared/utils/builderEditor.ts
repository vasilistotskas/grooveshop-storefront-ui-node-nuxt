import { splitLocale } from '~~/shared/i18n/localeFromPath'
import { isRecordPath } from './entityPaths'
import { privatePreviewOf, privatePreviewPath } from './privatePreview'
import { groupAnchor } from './sectionGroups'
import { PAGE_ANCHORS, STATIC_LAYOUT_ROUTES, isStaticLayoutPageType, layoutAnswersSearch, layoutOutletPreview, layoutRecordKind, staticLayoutPath } from './staticLayoutRoutes'
import type { LayoutRecordKind } from './staticLayoutRoutes'
import { BUILDER_CANVAS_QUERY, BUILDER_EDITOR_GROUPS, BUILDER_EDITOR_ROUTE, BUILDER_SHARE_PAGE_QUERY, BUILDER_SHARE_ROUTE } from '../constants/builderEditor'
import { zBuilderDocumentInvalidError } from '../openapi/zod.gen'
import type { BuilderDocumentKind } from '../types/builder'
import type { BuilderEditorGroup, BuilderPreviewResponse, BuilderSurface } from '../types/builderEditor'

/**
 * Whether a path is the page editor's own page, in any language
 * (`/_builder`, `/en/_builder`). The editor is not the store: it is drawn
 * in the platform's look, so the store's design, theme tokens and font
 * faces stay off it (`app/plugins/design.ts`, `server/plugins/tenant-theme.ts`,
 * `server/plugins/tenant-fonts.ts`). The
 * store itself is what its preview frame shows.
 */
export function isBuilderEditorPath(path: string): boolean {
  return splitLocale(path.split('?')[0] ?? '').route === BUILDER_EDITOR_ROUTE
}

/** Whether a path is a share-preview link, in any language (`/en/_builder/preview/<token>`). */
export function isBuilderSharePath(path: string): boolean {
  return splitLocale(path.split('?')[0] ?? '').route.startsWith(`${BUILDER_SHARE_ROUTE}/`)
}

/** The route of a share link for `token` showing the page `page` (a slug), without a locale prefix; `query` is what a search page is shown searching for. */
export function builderSharePath(token: string, page: string, query?: string): string {
  return `${BUILDER_SHARE_ROUTE}/${token}?${new URLSearchParams({ [BUILDER_SHARE_PAGE_QUERY]: page, ...(query && { query }) })}`
}

/**
 * A document key's kind and name: `group:header` is a `group` named
 * `header`; `theme`, the one document of its kind, has no name. The key is
 * one `BUILDER_DOCUMENT_KEY_PATTERN` admits.
 */
export function parseBuilderDocumentKey(key: string): { kind: BuilderDocumentKind, name?: string } {
  const [kind, name] = key.split(':', 2) as [BuilderDocumentKind, string | undefined]
  return name === undefined ? { kind } : { kind, name }
}

/** Whether `name` is a section group the editor shows (`BUILDER_EDITOR_GROUPS`), as a `group:<name>` key names it. */
export function isBuilderEditorGroup(name: string): name is BuilderEditorGroup {
  return (BUILDER_EDITOR_GROUPS as readonly string[]).includes(name)
}

/** Whether a document key is a page the store draws on its own: a page it made, or a template. */
export function builderPageKind(key: string): boolean {
  const { kind } = parseBuilderDocumentKey(key)
  return kind === 'page' || kind === 'template'
}

/**
 * Whether a document is a page that is there only once it is published: one the
 * store made, or one whose route answers 404 without it (`requiresLayout`).
 * Any other page is drawn without its document, its working part with it.
 */
export function builderDocumentMakesPage(key: string): boolean {
  const { kind, name } = parseBuilderDocumentKey(key)
  if (name === undefined || !builderPageKind(key)) return false
  return isStaticLayoutPageType(name) ? STATIC_LAYOUT_ROUTES[name].requiresLayout : kind === 'page'
}

/** The key of a document of `kind` named `name`: `builderDocumentKey('group', 'header')` is `group:header`. */
export function builderDocumentKey(kind: Exclude<BuilderDocumentKind, 'theme'>, name: string): string {
  return `${kind}:${name}`
}

/**
 * Where the store draws a page document alone, the address its preview
 * loads: a template at the route of its page type (`staticLayoutPath`), a
 * page the store made at its own slug. `undefined` for a document no page
 * draws alone (the theme, a section group, a template the page of every record
 * draws, `builderDocumentRecord`, one no link can name, `builderDocumentOutlet`,
 * a template of no route).
 */
export function builderDocumentPath(key: string): string | undefined {
  const { kind, name } = parseBuilderDocumentKey(key)
  if (!name) return undefined
  if (kind === 'template') return isStaticLayoutPageType(name) ? staticLayoutPath(name) : undefined
  return kind === 'page' ? `/${name}` : undefined
}

/**
 * The kind of record whose every page draws a document around it
 * (`RecordLayoutTemplate`: every blog post its article): it is previewed on a
 * record of the store and reaches the page of each. `undefined` for any other
 * document.
 */
export function builderDocumentRecord(key: string): LayoutRecordKind | undefined {
  const { kind, name } = parseBuilderDocumentKey(key)
  return kind === 'template' && name !== undefined ? layoutRecordKind(name) : undefined
}

/**
 * The address the editor previews a template at whose pages no link can name
 * (`OutletLayoutTemplate`: a message, an address nobody serves), or whose page
 * is private (`PRIVATE_PAGES`: drawn on sample data, never at the page's own
 * address); `undefined` for any other document.
 */
export function builderDocumentOutlet(key: string): string | undefined {
  const { kind, name } = parseBuilderDocumentKey(key)
  return kind === 'template' && name !== undefined ? privatePreviewPath(name) ?? layoutOutletPreview(name) : undefined
}

/** Whether a document's page is private, previewed on sample data with nobody behind it (`PRIVATE_PAGES`). */
export function builderDocumentPrivate(key: string): boolean {
  const { kind, name } = parseBuilderDocumentKey(key)
  return kind === 'template' && name !== undefined && privatePreviewPath(name) !== undefined
}

/** Whether a document is the template of the page that answers a search (`StaticLayoutRoute.answersSearch`). */
export function builderDocumentAnswersSearch(key: string): boolean {
  const { kind, name } = parseBuilderDocumentKey(key)
  return kind === 'template' && name !== undefined && layoutAnswersSearch(name)
}

/**
 * The block type of a document's ANCHOR, the section that is the page's
 * working part (`PAGE_ANCHORS`) or a section group's (`groupAnchor`: the
 * store's footer), or `undefined` for a document without one. A
 * page the store made under a template's name (`page:contact`) is drawn on the
 * same page, so it holds the same anchor, as Django has it (`page_type_of`,
 * `src/builder/storefront.py`).
 */
export function builderDocumentAnchor(key: string): string | undefined {
  const { kind, name } = parseBuilderDocumentKey(key)
  if (name === undefined) return undefined
  if (kind === 'group') return groupAnchor(name)
  if (!builderPageKind(key)) return undefined
  return Object.hasOwn(PAGE_ANCHORS, name) ? PAGE_ANCHORS[name as keyof typeof PAGE_ANCHORS] : undefined
}

/**
 * The page document of `keys` a store address draws, in any language: the
 * template of the route's page type, else a page the store made at that
 * slug; `undefined` for an address no document of `keys` draws alone (a
 * product, a blog post, the cart).
 */
export function builderDocumentAt(path: string, keys: readonly string[]): string | undefined {
  const route = routeOf(path)
  return keys.find(key => parseBuilderDocumentKey(key).kind === 'template' && builderDocumentPath(key) === route)
    ?? keys.find(key => parseBuilderDocumentKey(key).kind === 'page' && builderDocumentPath(key) === route)
}

/** The route of a store address: without its locale prefix, query, fragment and closing slash. */
const routeOf = (path: string): string => splitLocale(path.split(/[?#]/, 1)[0] ?? '').route.replace(/(.)\/+$/, '$1')

/** The route of a store address, in any language, when it is the page of a record of `kind`; else `undefined`. */
export function builderRecordAt(path: string, kind: LayoutRecordKind): string | undefined {
  const route = routeOf(path)
  return isRecordPath(kind, route) ? route : undefined
}

/** The page builder surface a path (with its query) is, or `null` for a page of the store (`BuilderSurface`). */
export function builderSurfaceOf(path: string): BuilderSurface | null {
  if (isBuilderEditorPath(path)) return 'editor'
  if (isBuilderSharePath(path)) return 'share'
  return hasBuilderCanvasMarker(path) || privatePreviewOf(path) ? 'canvas' : null
}

/**
 * Whether a preview is without the data of some section, of its pages or
 * around the header or the footer: what misses there is a read that failed, not
 * what the store made. The editor and a share link say so.
 */
export function previewReadFailed({ pages, navigation }: BuilderPreviewResponse): boolean {
  return navigation.readFailed === true || Object.values(pages).some(page => page.readFailed)
}

/** Whether a request path (with its query) asks for a store page as the editor's preview (`BUILDER_CANVAS_QUERY`). */
export function hasBuilderCanvasMarker(path: string): boolean {
  const query = path.split('#', 1)[0]!.split('?').slice(1).join('?')
  return new URLSearchParams(query).has(BUILDER_CANVAS_QUERY)
}

/**
 * Django's own words for refusing a builder write: the first problem of its
 * 400 `invalid_document` (`page_in_use`, `too_many_pages`, ...), whose
 * `detail` says only that the document has problems. Undefined for any
 * other error.
 */
export function builderRefusalOf(error: unknown): string | undefined {
  const body = zBuilderDocumentInvalidError.safeParse((error as { data?: unknown } | null)?.data)
  return body.success ? body.data.errors[0]?.message : undefined
}

/**
 * The document keys Django named on a `page_in_use` refusal (a delete
 * blocked because other pages or menus link to the page), from the first
 * such problem's `params.documents`. Undefined for any other error or when
 * no linking documents were named.
 */
export function builderLinkingDocuments(error: unknown): string[] | undefined {
  const body = zBuilderDocumentInvalidError.safeParse((error as { data?: unknown } | null)?.data)
  if (!body.success) return undefined
  const raw = body.data.errors.find(problem => problem.code === 'page_in_use')?.params?.documents
  const keys = raw ? raw.split(',').filter(Boolean) : []
  return keys.length ? keys : undefined
}
