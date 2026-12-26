/**
 * The text a preset starts with, by the setting's path (`heading`,
 * `prompt.title`): what the store's editor labels hold for it in the
 * language a draft is written in (`presets.<type>.<preset>`).
 */
export type BuilderPresetText = (type: string, preset: string) => Readonly<Record<string, string>> | undefined

/**
 * A new node `id` of `definition` as its preset `presetId` has it: the preset's
 * settings with its text filled in (`text`), its child blocks, each from its
 * own type's default preset, so a container arrives with something in it, and
 * every static part (`static`) from its block's default preset, under its
 * derived id, saying nothing until the merchant writes it (`asPart`: neither
 * the preset's text nor what an added block starts with, `editor.starts`) but
 * what its parent's preset says for it (`trigger.label`, by its slot). Every other node gets a fresh id (`newId`). What comes back is a
 * node a draft save accepts: `test/unit/app/builder/presets.spec.ts` holds
 * every block's default preset to that.
 */
export function builderPresetNode(
  definition: BlockDefinition,
  presetId: string,
  blocks: ReadonlyMap<string, BlockDefinition>,
  text: BuilderPresetText,
  id: string,
  newId: () => string,
  asPart = false,
): BuilderNode {
  const preset = definition.presets?.find(({ id }) => id === presetId)
  const settings = structuredClone({ ...(!asPart && definition.editor.starts), ...preset?.settings }) as Record<string, unknown>
  const slotOf = (path: string) => Object.keys(definition.static).find(slot => path.startsWith(`${slot}.`))
  const texts = Object.entries(asPart ? {} : text(definition.type, presetId) ?? {})
  for (const [path, value] of texts) if (!slotOf(path)) setPath(settings, path, value)
  const node: BuilderNode = { type: `${definition.type}@${definition.version}`, settings }
  const children = (preset?.blocks ?? []).flatMap((child) => {
    const childDefinition = blocks.get(child.type)
    if (!childDefinition) return []
    const childId = newId()
    const built = builderPresetNode(childDefinition, BUILDER_DEFAULT_PRESET, blocks, text, childId, newId)
    return [[childId, child.settings ? { ...built, settings: { ...built.settings, ...structuredClone(child.settings) } } : built] as const]
  })
  for (const [slot, type] of Object.entries(definition.static)) {
    const partDefinition = blocks.get(type)
    const partId = staticChildId(id, slot)
    if (!partDefinition) continue
    const part = builderPresetNode(partDefinition, BUILDER_DEFAULT_PRESET, blocks, text, partId, newId, true)
    for (const [path, value] of texts) if (slotOf(path) === slot) setPath(part.settings, path.slice(slot.length + 1), value)
    children.push([partId, part])
  }
  if (children.length > 0) {
    node.blocks = Object.fromEntries(children)
    node.blockOrder = children.map(([id]) => id)
  }
  return node
}

function setPath(settings: Record<string, unknown>, path: string, value: unknown): void {
  const keys = path.split('.')
  let cursor = settings
  for (const key of keys.slice(0, -1)) {
    const next = cursor[key]
    cursor = (cursor[key] = typeof next === 'object' && next !== null && !Array.isArray(next) ? next : {}) as Record<string, unknown>
  }
  cursor[keys.at(-1)!] = value
}
