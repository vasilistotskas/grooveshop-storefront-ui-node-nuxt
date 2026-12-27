/** One section or block as the editor's outline lists it. */
export interface BuilderOutlineNode {
  /** Unique across the documents the editor holds: `<document key>/<node id>` (`builderNodeRef`). */
  ref: string
  documentKey: string
  nodeId: string
  /** The block type, without its version. */
  blockType: string
  /**
   * The node's own name in the store's default language: the first of its
   * block's `editor.title` settings that has text. Absent when it has none,
   * or when this build does not define the block.
   */
  title?: string
  /** Hidden from shoppers (`disabled`), but kept in the document. */
  hidden: boolean
  /** The slot of its parent it fills, for a static part (`BlockConfig.static`): never dragged. */
  slot?: string
  /** Its page's working part (`builderDocumentAnchor`): moved like any section, never hidden, copied or removed. */
  anchor?: true
  /** That part where it always stays first (`builderAnchorRule`), so it is not moved either. */
  staysFirst?: true
  children: BuilderOutlineNode[]
}

/** The separator of a node reference: neither a document key nor a node id contains it. */
const REF_SEPARATOR = '/'

/** A node of one of the editor's documents, by reference. */
export function builderNodeRef(documentKey: string, nodeId: string): string {
  return `${documentKey}${REF_SEPARATOR}${nodeId}`
}

/** The document and node a reference names, or `undefined` for something that is not one. */
export function parseBuilderNodeRef(ref: string): { documentKey: string, nodeId: string } | undefined {
  const at = ref.lastIndexOf(REF_SEPARATOR)
  if (at < 0) return undefined
  const documentKey = ref.slice(0, at)
  const nodeId = ref.slice(at + 1)
  return BUILDER_DOCUMENT_KEY_PATTERN.test(documentKey) && BUILDER_NODE_ID_PATTERN.test(nodeId)
    ? { documentKey, nodeId }
    : undefined
}

/** A node's block type, without its version. */
export const builderBlockType = (node: BuilderNode): string => parseVersionedType(node.type)?.type ?? node.type

/**
 * A node's own name in the store's default language: the first of its
 * block's `editor.title` settings that has text; `undefined` when it has none,
 * or when this build does not define the block.
 */
export function builderNodeTitle(node: BuilderNode, blocks: ReadonlyMap<string, BlockDefinition>): string | undefined {
  return blocks.get(builderBlockType(node))?.editor.title
    ?.map(setting => settingAt(node.settings, setting))
    .find((value): value is string => typeof value === 'string' && value.trim() !== '')
    ?.trim()
}

/** A node of a document by its id, at any depth. */
export function findBuilderNode(draft: BuilderDocument, nodeId: string): BuilderNode | undefined {
  const search = (order: readonly string[], map: Readonly<Record<string, BuilderNode>>): BuilderNode | undefined => {
    for (const id of order) {
      const node = map[id]!
      const found = id === nodeId ? node : node.blockOrder ? search(node.blockOrder, node.blocks!) : undefined
      if (found) return found
    }
    return undefined
  }
  return search(draft.order, draft.sections)
}

/**
 * The key of the document that holds the node `nodeId`, at any depth, among
 * the working copies `documents`, or `undefined` when none does. Node ids are unique within a
 * document, and are UUIDs, so a node is in one of them.
 */
export function builderDocumentOfNode(documents: Readonly<Record<string, { draft: BuilderDocument }>>, nodeId: string): string | undefined {
  return Object.keys(documents).find(key => findBuilderNode(documents[key]!.draft, nodeId) !== undefined)
}

function outlineNode(
  documentKey: string,
  nodeId: string,
  node: BuilderNode,
  blocks: ReadonlyMap<string, BlockDefinition>,
  design: string | null | undefined,
  slot?: string,
): BuilderOutlineNode {
  const blockType = builderBlockType(node)
  const title = builderNodeTitle(node, blocks)
  const definition = blocks.get(blockType)
  /**
   * A static part the store's design does not draw changes nothing on its
   * pages, so it is left out, as the settings form leaves out a setting the
   * design does not draw; while it holds a setting (written in another design,
   * or before the part was one) it stays, to be cleared.
   */
  const listed = (childId: string, childSlot: string | undefined) => definition === undefined
    || childSlot === undefined
    || builderPartDrawn(definition, childSlot, design)
    || Object.keys(node.blocks![childId]!.settings).length > 0
  return {
    ref: builderNodeRef(documentKey, nodeId),
    documentKey,
    nodeId,
    blockType,
    ...(title !== undefined && { title }),
    hidden: node.disabled === true,
    ...(slot !== undefined && { slot }),
    children: (node.blockOrder ?? []).flatMap((childId) => {
      const childSlot = definition && staticSlotOf(definition, nodeId, childId)
      return listed(childId, childSlot) ? [outlineNode(documentKey, childId, node.blocks![childId]!, blocks, design, childSlot)] : []
    }),
  }
}

/**
 * A document's sections, and the blocks inside each, in their order: what
 * the outline draws for one document in a store of `design` (its tenant
 * schema), less the static parts that design does not draw and that hold
 * nothing. The document is a parsed working copy (`ZodBuilderDraft`), whose
 * orders name every node of their maps.
 */
export function builderOutline(
  documentKey: string,
  document: BuilderDocument,
  blocks: ReadonlyMap<string, BlockDefinition>,
  design?: string | null,
): BuilderOutlineNode[] {
  return document.order.map((id) => {
    const node = outlineNode(documentKey, id, document.sections[id]!, blocks, design)
    const { anchor, staysFirst } = builderAnchorRule(documentKey, document, id)
    return { ...node, ...(anchor && { anchor }), ...(staysFirst && { staysFirst }) }
  })
}

/** What dragging one row of the outline may do (`builderOutlineDrag`). */
export interface BuilderOutlineDrag {
  /** The rows it may be dropped beside, in order, itself among them. */
  siblings: readonly string[]
  /** The rows folded away while it is dragged. */
  folded: ReadonlySet<string>
}

/**
 * What dragging the row `ref` may do. A node moves among its own siblings
 * only, as the toolbar's Move up and Move down do. While it is dragged, the
 * rows below each sibling are folded away, so the siblings sit next to each
 * other and a drop between two of them is never a drop among the blocks of
 * one. `undefined` for a row the outline does not have.
 */
export function builderOutlineDrag(nodes: readonly BuilderOutlineNode[], ref: string): BuilderOutlineDrag | undefined {
  const levelOf = (level: readonly BuilderOutlineNode[]): readonly BuilderOutlineNode[] | undefined =>
    level.some(node => node.ref === ref) ? level : level.map(node => levelOf(node.children)).find(found => found !== undefined)
  const level = levelOf(nodes)
  if (!level) return undefined
  const below = (node: BuilderOutlineNode): string[] => node.children.flatMap(child => [child.ref, ...below(child)])
  return { siblings: level.map(node => node.ref), folded: new Set(level.flatMap(below)) }
}

/** Where a dragged row lands among its siblings (0 is the first), from the order the drop left the rows in. */
export function builderOutlineDropIndex(drag: BuilderOutlineDrag, ref: string, order: readonly string[]): number {
  return order.filter(row => drag.siblings.includes(row)).indexOf(ref)
}

/**
 * Whether a problem of a refused save is about the document as a whole (its
 * lists, its size): it names no node (`builderProblemNodeId`) and none of the
 * document's own settings (`/settings/<key>`), so no section and no page
 * setting can show it.
 */
export function builderDocumentProblem(path: string): boolean {
  return builderProblemNodeId(path) === undefined && parsePointer(path)[0] !== 'settings'
}

/**
 * Whether a problem of a refused save is about the node `nodeId` itself (its
 * place, its type, whether it is shown), not about one of its settings.
 */
export function builderNodeProblem(path: string, nodeId: string): boolean {
  const segments = parsePointer(path)
  return segments[0] !== 'i18n' && builderProblemNodeId(path) === nodeId && segments[segments.lastIndexOf(nodeId) + 1] !== 'settings'
}

/**
 * The node a problem of a refused save is about, from its JSON pointer into
 * what was sent: the deepest `/sections/<id>` or `/blocks/<id>` of the draft,
 * or the node of an overlay entry (`/i18n/<locale>/<id>/...`). `undefined`
 * for a problem with the document as a whole (its order, its size).
 */
export function builderProblemNodeId(path: string): string | undefined {
  const segments = parsePointer(path)
  if (segments[0] === 'i18n') return segments[2]
  let nodeId: string | undefined
  segments.forEach((segment, index) => {
    if ((segment === 'sections' || segment === 'blocks') && segments[index + 1] !== undefined) nodeId = segments[index + 1]
  })
  return nodeId
}
