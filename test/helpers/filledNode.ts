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
 * A section of `definition` as a merchant leaves it: its default preset as
 * the library inserts it, every block in it given what it needs to show
 * anything (`settings`), and every list it allows given children. Each type
 * it allows gets two, or one where two of each would pass the block's
 * `maxBlocks`, which is never passed. A block that takes one it stands in (a card in a card's foot)
 * keeps what it arrives with, for elements hold elements without end, and so
 * does one at the deepest level its section allows (`children.maxDepth`). Ids
 * are counted from the section's own, so the same section is the same node in
 * every run.
 */
export function filledSection(definition: BlockDefinition, id: string, fill: NodeFill): BuilderNode {
  let counter = 0
  const newId = () => `n${++counter}`

  const populate = (node: BuilderNode, above: readonly string[] = [], deepest = BUILDER_MAX_NODE_DEPTH): BuilderNode => {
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
    const missing = full ? [] : own.children.allowed.filter(allowed => !blockOrder.some(childId => nodeType(blocks[childId]!) === allowed))
    const room = (own.limits.maxBlocks ?? Number.POSITIVE_INFINITY) - blockOrder.length
    const each = missing.length * LIST_CHILDREN <= room ? LIST_CHILDREN : 1
    for (const allowed of missing.slice(0, Math.max(0, Math.floor(room / each)))) {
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

  return populate(builderPresetNode(definition, BUILDER_DEFAULT_PRESET, fill.blocks, fill.presetText, id, newId))
}

/** A node's block type, without its version. */
export const nodeType = (node: BuilderNode) => node.type.split('@')[0]!

/** Every node id `sectionProps` handed down in `props`, at any depth. */
export function nodeIds(props: unknown): string[] {
  if (Array.isArray(props)) return props.flatMap(nodeIds)
  if (typeof props !== 'object' || props === null) return []
  return Object.entries(props).flatMap(([key, value]) => key === 'nodeId' && typeof value === 'string' ? [value] : nodeIds(value))
}
