import type { BlockDefinition, BuilderNode } from '../types/builder'
import { staticChildId } from './staticParts'
import { parseVersionedType } from './upgrade'

/**
 * The props a section component receives for a parsed node: its settings,
 * and each list of children under the prop the block names for it
 * (`childList`), in order: the flat props shape the section components
 * were written against, so no component has to read blocks itself.
 *
 * Every child, in a list or as a static part (the prop named by its slot,
 * `static`; a part is never in a list), carries its own `nodeId`, which the
 * renderer marks it with on the editor's preview (`useBuilderMark`). No block
 * may have a setting of that name (`buildBlockCatalogue`).
 *
 * A block with an `itemList` gets all its children, of any type, as one list
 * of `{ type, part }` under that prop instead of `childList`'s lists.
 *
 * A disabled child is left out, as a hidden slide would be, and so is a hidden
 * part. A block with no children has no list prop at all (an empty list and
 * none render alike).
 * The node must come from `parseDocument`: its types are known and its
 * settings already match their schemas.
 */
export function sectionProps(
  node: BuilderNode,
  id: string,
  registry: ReadonlyMap<string, BlockDefinition>,
): Record<string, unknown> {
  const definition = registry.get(parseVersionedType(node.type)?.type ?? '')
  const lists: Record<string, Record<string, unknown>[]> = {}
  const items: Record<string, unknown>[] = []
  const parts: Record<string, Record<string, unknown>> = {}
  const partIds = new Set<string>()
  const places: Record<string, number> = {}
  for (const slot of Object.keys(definition?.static ?? {})) {
    const partId = staticChildId(id, slot)
    const part = node.blocks?.[partId]
    partIds.add(partId)
    if (part && !part.disabled) parts[slot] = { ...sectionProps(part, partId, registry), nodeId: partId }
  }
  for (const childId of node.blockOrder ?? []) {
    if (partIds.has(childId)) continue
    const child = node.blocks?.[childId]
    if (definition?.itemList && child && !child.disabled) {
      items.push({ type: parseVersionedType(child.type)?.type, part: { ...sectionProps(child, childId, registry), nodeId: childId } })
      continue
    }
    const list = definition && child ? definition.childList[parseVersionedType(child.type)?.type ?? ''] : undefined
    if (!list || !child) continue
    const place = places[list] ?? 0
    places[list] = place + 1
    if (!child.disabled) (lists[list] ??= []).push({ ...sectionProps(child, childId, registry), nodeId: childId, ...(definition!.childPlaces && { place }) })
  }
  return { ...node.settings, ...lists, ...(definition?.itemList && items.length > 0 && { [definition.itemList]: items }), ...parts }
}
