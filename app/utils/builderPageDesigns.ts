import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from '~~/i18n/locales'
import type { SupportedLocale } from '~~/i18n/locales'

/**
 * A page to start a new one from: sections of today's blocks with texts to
 * replace, as `{ document, i18n }`, the shape of the seeds
 * (`test/fixtures/builder/seeds`), and which of the texts are `notes`. It names no colour, so a store draws it in its
 * own, and no picture, so each section draws what it draws without one until
 * the store picks its own.
 */
interface BuilderPageDesign {
  document: BuilderDocument
  i18n: BuilderOverlay
  /** The texts that are notes to the merchant, by node and pointer: what to write there, never words for a shopper. */
  notes: Record<string, SettingsPointer[]>
}

const files = import.meta.glob<BuilderPageDesign>('~/builder/pages/*.json', { eager: true, import: 'default' })

/**
 * The designs "New page" offers, by name: one file each in
 * `app/builder/pages/`, in the order of their names. They are data, edited by
 * hand and named in the editor's labels (`pageDesigns.<name>`):
 * `test/unit/server/utils/builderSeeds.spec.ts` holds each to the real blocks
 * of every design of store, as it does the seeds.
 *
 * Imported by the editor alone, as `builderEditorBlocks`.
 */
export const builderPageDesigns: ReadonlyMap<string, BuilderPageDesign> = new Map(
  Object.entries(files).map(([path, design]) => [path.split('/').at(-1)!.replace('.json', ''), design]),
)

/**
 * A new page as `design` has it, for one store: without the sections whose
 * store feature is off (`featureOn`), which Django would refuse, with the
 * texts of the languages the store serves (`locales`), and every node under an
 * id of its own, so two pages of one design share none.
 */
export function builderPageFromDesign(
  { document, i18n }: BuilderPageDesign,
  { blocks, featureOn, locales, newId }: {
    blocks: ReadonlyMap<string, BlockDefinition>
    featureOn: (feature: StoreFeatureName) => boolean
    locales: readonly string[]
    newId: () => string
  },
): BuilderWorkingCopy {
  const order = document.order.filter((id) => {
    const feature = blocks.get(builderBlockType(document.sections[id]!))?.feature
    return !feature || featureOn(feature)
  })
  const served = Object.fromEntries(Object.entries(i18n).filter(([locale]) => locales.includes(locale)))
  return withFreshIds({ draft: { ...document, order }, i18n: served }, newId, blocks)
}

/** The block types of a design's sections, in page order: what its schematic draws. */
export const builderDesignSections = ({ document }: BuilderPageDesign): string[] =>
  document.order.map(id => builderBlockType(document.sections[id]!))

/** A text of a block type at a pointer, as one key. */
const textKey = (node: BuilderNode, pointer: string, text: unknown) => JSON.stringify([builderBlockType(node), pointer, text])

/** What an element arrives with that tells the merchant what to write there: any other text it arrives with (a button's) says something true to a shopper. */
const STARTING_NOTES: Readonly<Record<string, readonly string[]>> = {
  text: ['content'], card: ['title'], tabs_item: ['label', 'content'], accordion_item: ['label', 'content'],
  modal: ['title'], slideover: ['title'], dropdown_menu_item: ['label'],
}

/** Every note of every design, in every language, and every one an element arrives with. A new page's nodes have ids of their own, so a note is known by its block, its setting and its words. */
const noteKeys: ReadonlySet<string> = new Set([
  ...Object.entries(STARTING_NOTES).flatMap(([type, settings]) =>
    settings.map(setting => JSON.stringify([type, `/${setting}`, builderPresetText(type, BUILDER_DEFAULT_PRESET)![setting]]))),
  ...[...builderPageDesigns.values()].flatMap(({ document, i18n, notes }) =>
    builderDocumentNodes(document).flatMap(({ id, node }) => (notes[id] ?? []).flatMap(pointer => [
      textKey(node, pointer, settingAtKeys(node.settings, parsePointer(pointer))),
      ...Object.values(i18n).map(nodes => textKey(node, pointer, nodes[id]?.[pointer])),
    ]))),
])

/** A node that still says to a shopper what a design said to the merchant, and the language it says it in: the draft's where both do. */
export interface BuilderPageNote {
  nodeId: string
  node: BuilderNode
  locale: SupportedLocale
}

/**
 * The notes of a design, or of an element that was added, still on a page as they were, one a node, in page
 * order: what the merchant was to write over. A hidden node is not published,
 * nor is what it holds.
 */
export function builderPageNotes({ draft, i18n }: BuilderWorkingCopy): BuilderPageNote[] {
  const shown = (order: readonly string[], nodes: Readonly<Record<string, BuilderNode>>): { nodeId: string, node: BuilderNode }[] =>
    order.flatMap((nodeId) => {
      const node = nodes[nodeId]!
      return node.disabled ? [] : [{ nodeId, node }, ...shown(node.blockOrder ?? [], node.blocks ?? {})]
    })
  return shown(draft.order, draft.sections).flatMap(({ nodeId, node }) => {
    const textsIn = (locale: SupportedLocale) => locale === DEFAULT_LOCALE
      ? Object.entries(node.settings).map(([setting, text]) => [`/${setting}`, text] as const)
      : Object.entries(i18n[locale]?.[nodeId] ?? {})
    const locale = [DEFAULT_LOCALE, ...SUPPORTED_LOCALES.filter(other => other !== DEFAULT_LOCALE)]
      .find(locale => textsIn(locale).some(([pointer, text]) => noteKeys.has(textKey(node, pointer, text))))
    return locale ? [{ nodeId, node, locale }] : []
  })
}
