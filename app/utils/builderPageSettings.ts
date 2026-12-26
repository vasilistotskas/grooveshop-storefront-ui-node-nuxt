/**
 * A page's own settings in the editor: the root settings of a page or
 * template document (`BUILDER_DOCUMENT_ROOTS`, its search-engine copy and
 * its `heading`), as the page-settings panel shows and writes them. Every
 * one is a text, translatable, in the draft's settings or the translation
 * overlay under `BUILDER_DOCUMENT_NODE_ID`.
 */

/** The search-engine copy among the root settings. */
const SEARCH_SETTINGS: ReadonlySet<string> = new Set(['seoTitle', 'seoDescription', 'seoKeywords'])

/** One text the panel edits: the setting's name and the most characters it holds, from the root's schema. */
export interface BuilderPageSettingField {
  key: string
  maxLength?: number
}

/**
 * The texts a document's panel edits, in the root schema's order: every
 * translatable text setting of its kind, without `heading` where its body
 * draws no fallback h1 (`BUILDER_HEADING_DOCUMENTS`), and without the
 * search-engine copy where the page never reads the template's: on a template
 * the page of every record draws (`builderDocumentRecord`), which has the
 * record's own, on the search page (`builderDocumentAnswersSearch`), and on one
 * no search engine sees (`builderDocumentOutlet`). Empty for a document kind with no such root (the
 * theme, a section group).
 */
export function builderPageSettingFields(documentKey: string): BuilderPageSettingField[] {
  const root = BUILDER_DOCUMENT_ROOTS[parseBuilderDocumentKey(documentKey).kind]
  if (!root) return []
  const properties = (blockSettingsJsonSchema(root.schema).properties ?? {}) as Record<string, { type?: string, maxLength?: number }>
  const translatable = new Set(root.translatable)
  const hasSearchCopy = builderDocumentRecord(documentKey) === undefined && !builderDocumentAnswersSearch(documentKey) && builderDocumentOutlet(documentKey) === undefined
  return Object.entries(properties)
    .filter(([key, property]) => property.type === 'string' && translatable.has(formatPointer([key])))
    .filter(([key]) => key !== 'heading' || BUILDER_HEADING_DOCUMENTS.has(documentKey))
    .filter(([key]) => !SEARCH_SETTINGS.has(key) || hasSearchCopy)
    .map(([key, property]) => ({ key, maxLength: property.maxLength }))
}

/**
 * What the page settings of a document hold: its texts, whether its trail is
 * drawn at its top, where the store's design (`design`, its tenant schema)
 * has one (`pageHasTrail`), the way back to the standard page (one with a working part of its own, `builderStandardPage`)
 * and the deletion of a page the store made, the last two for who may edit.
 * The outline offers the settings when there is any of them, and the panel
 * shows each, so nothing in the panel is without a way to it.
 */
export function builderPageSettingsHold(documentKey: string, canEdit: boolean, design: string | null | undefined): { texts: boolean, trail: boolean, standard: boolean, deletion: boolean } {
  const { kind, name } = parseBuilderDocumentKey(documentKey)
  return {
    texts: builderPageSettingFields(documentKey).length > 0,
<<<<<<< HEAD
    trail: (kind === 'template' || kind === 'page') && pageTakesTrail(name, design),
    standard: canEdit && builderPageKind(documentKey) && builderDocumentAnchor(documentKey) !== undefined,
    deletion: canEdit && kind === 'page',
=======
    standard: canEdit && builderPageKind(documentKey) && builderDocumentAnchor(documentKey) !== undefined,
    deletion: canEdit && parseBuilderDocumentKey(documentKey).kind === 'page',
>>>>>>> origin/main
  }
}

/** A root setting's text: the draft's, or its translation into `locale` when that is not the draft's language. */
export function builderPageSettingValue(copy: BuilderWorkingCopy, key: string, locale?: string): string {
  const value = locale === undefined
    ? copy.draft.settings?.[key]
    : builderTranslationAt(copy, locale, BUILDER_DOCUMENT_NODE_ID, formatPointer([key]))
  return typeof value === 'string' ? value : ''
}

/**
 * The copy with one root setting set: in the draft, or as its translation
 * into `locale`. An empty text takes the setting out (a translation then
 * falls back to the draft's), and a draft left with no root settings drops
 * its `settings`.
 */
export function setBuilderPageSetting(copy: BuilderWorkingCopy, key: string, value: string, locale?: string): BuilderWorkingCopy {
  if (locale !== undefined) return setNodeTranslation(copy, locale, BUILDER_DOCUMENT_NODE_ID, formatPointer([key]), value)
  return withRootSetting(copy, key, value === '' ? undefined : value)
}

/** The copy with the trail left out of its page's top, or back there: a choice of the page and no text, the same in every language. */
export function setBuilderPageTrail(copy: BuilderWorkingCopy, hidden: boolean): BuilderWorkingCopy {
  return withRootSetting(copy, 'hideTrail', hidden || undefined)
}

/** The copy with one root setting of its draft set, or taken out. */
function withRootSetting(copy: BuilderWorkingCopy, key: string, value: unknown): BuilderWorkingCopy {
  const { [key]: _, ...others } = copy.draft.settings ?? {}
  const settings = value === undefined ? others : { ...others, [key]: value }
  const { settings: __, ...draft } = copy.draft
  return { ...copy, draft: Object.keys(settings).length ? { ...draft, settings } : draft }
}

/**
 * The root setting a problem Django named points at, when it is one of the
 * document's own: `/settings/<key>` in the draft, or
 * `/i18n/<locale>/@document/<pointer>` in the language being edited.
 */
export function builderProblemPageSetting(pointer: string, locale?: string): string | undefined {
  const segments = parsePointer(pointer)
  if (segments[0] === 'settings' && locale === undefined) return segments[1]
  return locale === undefined ? undefined : builderProblemSettingPath(pointer, BUILDER_DOCUMENT_NODE_ID, locale)?.split('.')[0]
}
