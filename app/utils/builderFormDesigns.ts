import type { SupportedLocale } from '~~/i18n/locales'

/**
 * A form ready to be used, in both languages, as `{ node, i18n }`: the `form`
 * under the id `form`, with its fields. It names no store and asks for nothing of
 * a special category (GDPR art. 9).
 */
interface BuilderFormDesign {
  node: BuilderNode
  i18n: BuilderOverlay
}

const files = import.meta.glob<BuilderFormDesign>('~/builder/forms/*.json', { eager: true, import: 'default' })

/**
 * The forms the library offers beside the empty one, by name: one file each in
 * `app/builder/forms/`, named in the editor's labels (`formDesigns.<name>`) and
 * held to the real blocks by `formDesigns.spec.ts`. Imported by the editor
 * alone, as `builderEditorBlocks`.
 */
export const builderFormDesigns: ReadonlyMap<string, BuilderFormDesign> = new Map(
  Object.entries(files).map(([path, design]) => [path.split('/').at(-1)!.replace('.json', ''), design]),
)

/** `design` for one place of a page: every node under an id of its own, with its texts in the languages the store serves. */
export function builderFormFromDesign(
  { node, i18n }: BuilderFormDesign,
  { blocks, locales, newId }: { blocks: ReadonlyMap<string, BlockDefinition>, locales: readonly string[], newId: () => string },
): { id: string, node: BuilderNode, i18n: BuilderOverlay } {
  const served = Object.fromEntries(Object.entries(i18n).filter(([locale]) => locales.includes(locale as SupportedLocale)))
  const { draft, i18n: texts } = withFreshIds({ draft: { sections: { form: node }, order: ['form'] }, i18n: served }, newId, blocks)
  const id = draft.order[0]!
  return { id, node: draft.sections[id]!, i18n: texts }
}
