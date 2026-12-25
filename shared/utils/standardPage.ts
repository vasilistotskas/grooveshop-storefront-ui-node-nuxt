/** What a new node of a block is made from: its type, its version and the parts it cannot be without. */
type NodeBlock = Pick<CatalogueBlock, 'type' | 'version' | 'static'>

/** A node `id` of the block `type`, with no settings, its parts (`static`) in their places. */
export function standardNode(type: string, id: string, blocks: ReadonlyMap<string, NodeBlock>): BuilderNode {
  const block = blocks.get(type)
  if (!block) throw new Error(`The standard page names "${type}", which is not a defined block`)
  const parts = Object.entries(block.static ?? {}).map(([slot, part]) => {
    const partId = staticChildId(id, slot)
    return [partId, standardNode(part, partId, blocks)] as const
  })
  return {
    type: `${type}@${block.version}`,
    settings: {},
    ...(parts.length > 0 && { blocks: Object.fromEntries(parts), blockOrder: parts.map(([partId]) => partId) }),
  }
}

/** The document of a page made of these sections (`standardPageTypes`), as a store that saved none has it. */
export function standardPageDocument(types: readonly string[], blocks: ReadonlyMap<string, NodeBlock>): BuilderDocument {
  return { sections: Object.fromEntries(types.map(type => [type, standardNode(type, type, blocks)])), order: [...types] }
}
