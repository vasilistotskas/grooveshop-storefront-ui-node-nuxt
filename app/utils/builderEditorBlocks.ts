import { nuxtUiBlocks } from '~~/shared/builder/nuxt-ui/blocks'

/**
 * Builds the editor's block registry from `definitions`, keyed by type, and
 * checks each block's `editor.partSettings` against the element schema of its
 * static slot: every listed name must be a setting of that element, and no
 * required setting of the element may be left out.
 */
export function buildEditorBlocks(definitions: readonly BlockDefinition[]): ReadonlyMap<string, BlockDefinition> {
  const byType = new Map(definitions.map(definition => [definition.type, definition]))
  for (const definition of definitions) {
    for (const [slot, partType] of Object.entries(definition.static)) {
      const part = byType.get(partType)
      if (part && Object.keys(part.static).length > 0) {
        throw new Error(`${definition.type}: the static slot ${slot} holds ${partType}, which has static parts of its own`)
      }
    }
    for (const [slot, drawn] of Object.entries(definition.editor.partSettings ?? {})) {
      const partType = definition.static[slot]
      const part = partType ? byType.get(partType) : undefined
      if (!part) {
        throw new Error(`${definition.type}: editor.partSettings.${slot} names "${partType ?? slot}", which is not a defined block`)
      }
      const settings = new Set(Object.keys(part.schema.shape))
      const unknown = drawn.filter(setting => !settings.has(setting))
      if (unknown.length > 0) {
        throw new Error(`${definition.type}: editor.partSettings.${slot} names ${unknown.join(', ')}, which ${part.type} does not have`)
      }
      const required = [...settings].filter(setting => !part.schema.shape[setting]!.safeParse(undefined).success)
      const hidden = required.filter(setting => !drawn.includes(setting))
      if (hidden.length > 0) {
        throw new Error(`${definition.type}: editor.partSettings.${slot} leaves out the required ${hidden.join(', ')} of ${part.type}, which the form must offer`)
      }
    }
  }
  return byType
}

/**
 * The block definitions of this build, for the page editor in the browser:
 * the same `app/blocks/**\/*.block.ts` files the server's catalogue is made
 * of (`modules/builder-blocks`), and the blocks of the Nuxt UI elements, keyed
 * by type.
 *
 * Imported by the editor alone: the definitions carry their Zod schemas,
 * which have no place in the storefront's public pages.
 */
const modules = import.meta.glob<{ default: BlockDefinition }>('~/blocks/**/*.block.ts', { eager: true })

export const builderEditorBlocks: ReadonlyMap<string, BlockDefinition> = buildEditorBlocks(
  [...Object.values(modules).map(({ default: definition }) => definition), ...nuxtUiBlocks],
)
