import { BUILDER_MAX_NODE_DEPTH } from '../../shared/constants/builder'
import { BUILDER_DEFAULT_PRESET } from '../../shared/constants/builderEditor'
import { builderPresetNode } from '../../app/utils/builderLibrary'
import type { BuilderPresetText } from '../../app/utils/builderLibrary'
import type { BlockDefinition, BuilderNode } from '../../shared/types/builder'

/** How many children of each type a block allows are added to it when its preset made none: a list is drawn from more than one. */
const LIST_CHILDREN = 2

/** What a node is filled from. */
export interface NodeFill {
  blocks: ReadonlyMap<string, BlockDefinition>
  presetText: BuilderPresetText
  /** The settings a block of this type gets over its preset's (`node` as the library made it). */
  settings: (definition: BlockDefinition, node: BuilderNode) => Record<string, unknown>
}

/**
 * Sections of `definition` as a merchant leaves them: its default preset as
 * the library inserts it, every block in it given what it needs to show
 * anything (`settings`), and every list it allows given children. Each type
 * it allows gets two, or one where two of each would pass the block's
 * `maxBlocks`, which is never passed: the types one section has no room for
 * stand in the next, so every type is drawn, and nearly always one section is all. A block that takes one it stands in (a card in a card's foot)
 * keeps what it arrives with, for elements hold elements without end, and so
 * does one at the deepest level its section allows (`children.maxDepth`). Ids
 * are counted from the section's own, so the same section is the same node in
 * every run.
 */
export function filledSections(definition: BlockDefinition, id: string, fill: NodeFill): Record<string, BuilderNode> {
  let counter = 0
  /** The types the last section had no room for. */
  let left: readonly string[] = []
  const newId = () => `n${++counter}`

  const populate = (node: BuilderNode, above: readonly string[] = [], deepest = BUILDER_MAX_NODE_DEPTH, types?: readonly string[]): BuilderNode => {
    const own = fill.blocks.get(nodeType(node))!
    const line = [...above, own.type]
    const limit = Math.min(deepest, line.length + (own.children.maxDepth ?? BUILDER_MAX_NODE_DEPTH))
    const blocks: Record<string, BuilderNode> = {}
    const blockOrder: string[] = []
    for (const childId of node.blockOrder ?? []) {
      blocks[childId] = populate(node.blocks![childId]!, line, limit)
      blockOrder.push(childId)
    }
    const full = line.length >= limit || own.children.allowed.some(allowed => line.includes(allowed))
    const missing = full ? [] : (types ?? own.children.allowed).filter(allowed => !blockOrder.some(childId => nodeType(blocks[childId]!) === allowed))
    const room = (own.limits.maxBlocks ?? Number.POSITIVE_INFINITY) - blockOrder.length
    const each = missing.length * LIST_CHILDREN <= room ? LIST_CHILDREN : 1
    const fitting = missing.slice(0, Math.max(0, Math.floor(room / each)))
    if (above.length === 0) left = missing.slice(fitting.length)
    for (const allowed of fitting) {
      for (let added = 0; added < each; added++) {
        const childId = newId()
        blocks[childId] = populate(builderPresetNode(fill.blocks.get(allowed)!, BUILDER_DEFAULT_PRESET, fill.blocks, fill.presetText, childId, newId), line, limit)
        blockOrder.push(childId)
      }
    }
    return {
      ...node,
      settings: { ...node.settings, ...fill.settings(own, node) },
      ...(blockOrder.length > 0 && { blocks, blockOrder }),
    }
  }

  const section = (sectionId: string, types?: readonly string[]) =>
    populate(builderPresetNode(definition, BUILDER_DEFAULT_PRESET, fill.blocks, fill.presetText, sectionId, newId), [], BUILDER_MAX_NODE_DEPTH, types)
  const sections = { [id]: section(id) }
  while (left.length > 0) {
    const before = left.length
    const next = `${id}-${Object.keys(sections).length + 1}`
    sections[next] = section(next, left)
    if (left.length === before) throw new Error(`${definition.type} has no room for ${left.join(', ')}`)
  }
  return sections
}

/** A node's block type, without its version. */
export const nodeType = (node: BuilderNode) => node.type.split('@')[0]!

/** Every node id `sectionProps` handed down in `props`, at any depth. */
export function nodeIds(props: unknown): string[] {
  if (Array.isArray(props)) return props.flatMap(nodeIds)
  if (typeof props !== 'object' || props === null) return []
  return Object.entries(props).flatMap(([key, value]) => key === 'nodeId' && typeof value === 'string' ? [value] : nodeIds(value))
}
