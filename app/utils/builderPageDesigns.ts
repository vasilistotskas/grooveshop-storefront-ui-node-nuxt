/**
 * A page to start a new one from: sections of today's blocks with texts to
 * replace, as `{ document, i18n }`, the shape of the seeds
 * (`test/fixtures/builder/seeds`). It names no colour, so a store draws it in its
 * own, and no picture, so each section draws what it draws without one until
 * the store picks its own.
 */
interface BuilderPageDesign {
  document: BuilderDocument
  i18n: BuilderOverlay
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
