/**
 * The changes the editor makes to a document's structure, as pure functions
 * of a working copy (`draft` and its overlay `i18n`). Each returns a new copy
 * and leaves its argument alone, so the editor's undo history can keep the
 * copies it had. Node ids are unique across a document (Django checks it), so
 * a node is named by its id alone.
 */

/** Where a node sits: its parent (none for a section) and the order it is listed in. */
interface NodePlace {
  node: BuilderNode
  parent?: BuilderNode
  parentId?: string
  order: string[]
}

function findIn(container: { order: string[], map: Record<string, BuilderNode> }, nodeId: string, parent?: { node: BuilderNode, id: string }): NodePlace | undefined {
  for (const id of container.order) {
    const node = container.map[id]!
    if (id === nodeId) return { node, parent: parent?.node, parentId: parent?.id, order: container.order }
    const below = node.blockOrder?.length
      ? findIn({ order: node.blockOrder, map: node.blocks! }, nodeId, { node, id })
      : undefined
    if (below) return below
  }
  return undefined
}

function placeOf(draft: BuilderDocument, nodeId: string): NodePlace | undefined {
  return findIn({ order: draft.order, map: draft.sections }, nodeId)
}

/** A node and every node below it, depth first. */
function subtree(node: BuilderNode, nodeId: string): Array<{ id: string, node: BuilderNode }> {
  return [
    { id: nodeId, node },
    ...(node.blockOrder ?? []).flatMap(childId => subtree(node.blocks![childId]!, childId)),
  ]
}

/** Every node of a document, depth first. */
function allNodes(draft: BuilderDocument): Array<{ id: string, node: BuilderNode }> {
  return draft.order.flatMap(id => subtree(draft.sections[id]!, id))
}

/**
 * Where a node stands: each order it is reached through, the page's first, and
 * its own siblings last; nothing for a node that is gone. Two paths are the
 * same exactly while neither the node nor anything around it was moved, added
 * or removed.
 */
export function builderNodePath(copy: BuilderWorkingCopy, nodeId: string): readonly (readonly string[])[] {
  const place = placeOf(copy.draft, nodeId)
  if (!place) return []
  return [...(place.parentId === undefined ? [] : builderNodePath(copy, place.parentId)), place.order]
}

/** The ids of a node and its siblings, in order: the sections of the document, or the blocks of its parent. */
export function builderNodeSiblings(copy: BuilderWorkingCopy, nodeId: string): readonly string[] | undefined {
  return placeOf(copy.draft, nodeId)?.order
}

/**
 * The parent block and slot of a static part (`BlockConfig.static`), or
 * `undefined` for a section or a node a merchant added.
 */
export function builderStaticPart(copy: BuilderWorkingCopy, nodeId: string, blocks: ReadonlyMap<string, BlockDefinition>): BuilderStaticPartContext | undefined {
  const place = placeOf(copy.draft, nodeId)
  const parent = place?.parent && blocks.get(builderBlockType(place.parent))
  const slot = parent && place?.parentId ? staticSlotOf(parent, place.parentId, nodeId) : undefined
  return parent && slot !== undefined ? { parent, slot } : undefined
}

/**
 * The slot of the static part `nodeId` is (`BlockConfig.static`), or
 * `undefined` for a node a merchant added. A part may be hidden, never moved,
 * duplicated or removed: its section draws it in its own place.
 */
export function builderStaticSlot(copy: BuilderWorkingCopy, nodeId: string, blocks: ReadonlyMap<string, BlockDefinition>): string | undefined {
  return builderStaticPart(copy, nodeId, blocks)?.slot
}

/** Whether a node can move to place `to` among its siblings (0 is the first), a place other than its own. */
export function canMoveNode(copy: BuilderWorkingCopy, nodeId: string, to: number): boolean {
  const place = placeOf(copy.draft, nodeId)
  if (!place) return false
  return Number.isInteger(to) && to >= 0 && to < place.order.length && to !== place.order.indexOf(nodeId)
}

/** The copy with a node moved to place `to` among its siblings; the copy itself when it cannot move there. */
export function moveNode(copy: BuilderWorkingCopy, nodeId: string, to: number): BuilderWorkingCopy {
  if (!canMoveNode(copy, nodeId, to)) return copy
  const next = structuredClone(copy)
  const { order } = placeOf(next.draft, nodeId)!
  order.splice(order.indexOf(nodeId), 1)
  order.splice(to, 0, nodeId)
  return next
}

/** The copy with a node hidden from shoppers, or shown again. It stays in the document either way. */
export function setNodeHidden(copy: BuilderWorkingCopy, nodeId: string, hidden: boolean): BuilderWorkingCopy {
  const next = structuredClone(copy)
  const place = placeOf(next.draft, nodeId)
  if (!place) return copy
  if (hidden) place.node.disabled = true
  else delete place.node.disabled
  return next
}

/** The copy without a node, the nodes below it, and their translations. */
export function removeNode(copy: BuilderWorkingCopy, nodeId: string): BuilderWorkingCopy {
  const next = structuredClone(copy)
  const place = placeOf(next.draft, nodeId)
  if (!place) return copy
  const removed = new Set(subtree(place.node, nodeId).map(({ id }) => id))
  const without = <Value>(map: Record<string, Value>, ids: ReadonlySet<string>) =>
    Object.fromEntries(Object.entries(map).filter(([id]) => !ids.has(id)))
  place.order.splice(place.order.indexOf(nodeId), 1)
  if (place.parent) {
    place.parent.blocks = without(place.parent.blocks!, removed)
    if (place.parent.blockOrder!.length === 0) {
      delete place.parent.blocks
      delete place.parent.blockOrder
    }
  }
  else {
    next.draft.sections = without(next.draft.sections, removed)
  }
  next.i18n = Object.fromEntries(Object.entries(next.i18n).map(([locale, nodes]) => [locale, without(nodes, removed)]))
  return next
}

/** Whether a node has as many children of a type as it has a place for (`editor.most`), the hidden ones counted. */
const hasMost = (parent: BuilderNode, definition: BlockDefinition | undefined, type: string): boolean => {
  const most = definition?.editor.most?.[type]
  return most !== undefined && Object.values(parent.blocks ?? {}).filter(child => builderBlockType(child) === type).length >= most
}

/**
 * Whether one more copy of a node fits its document: its parent's `maxBlocks`,
 * the `maxPerTemplate` of every block type in it, as the catalogue states
 * them, and the lists a document may read (`DATA_LIMITS.maxQueriesPerDocument`).
 * Django checks the same limits, and the settings' own on save.
 */
export function canDuplicateNode(copy: BuilderWorkingCopy, nodeId: string, blocks: ReadonlyMap<string, BlockDefinition>): boolean {
  const place = placeOf(copy.draft, nodeId)
  if (!place || builderStaticSlot(copy, nodeId, blocks) !== undefined) return false
  const parentLimit = place.parent ? blocks.get(builderBlockType(place.parent))?.limits.maxBlocks : undefined
  if (parentLimit !== undefined && place.order.length >= parentLimit) return false
  if (place.parent && hasMost(place.parent, blocks.get(builderBlockType(place.parent)), builderBlockType(place.node))) return false
  if (builderListCount(Object.values(copy.draft.sections), blocks) + builderListCount([place.node], blocks) > DATA_LIMITS.maxQueriesPerDocument) return false
  const added = subtree(place.node, nodeId).map(({ node }) => builderBlockType(node))
  const present = allNodes(copy.draft).map(({ node }) => builderBlockType(node))
  return [...new Set(added)].every((type) => {
    const limit = blocks.get(type)?.limits.maxPerTemplate
    const count = (types: string[]) => types.filter(other => other === type).length
    return limit === undefined || count(present) + count(added) <= limit
  })
}

/**
 * A fresh id (`newId`) for a node and every node below it, by its own; a
 * static part's is derived from its parent's (`staticChildId`).
 */
function freshIds(node: BuilderNode, id: string, newId: () => string, blocks: ReadonlyMap<string, BlockDefinition>): Map<string, string> {
  const ids = new Map<string, string>()
  const name = (node: BuilderNode, id: string, fresh: string): void => {
    ids.set(id, fresh)
    const definition = blocks.get(builderBlockType(node))
    for (const childId of node.blockOrder ?? []) {
      const slot = definition && staticSlotOf(definition, id, childId)
      name(node.blocks![childId]!, childId, slot === undefined ? newId() : staticChildId(fresh, slot))
    }
  }
  name(node, id, newId())
  return ids
}

/** A copy of a node with every node below it under its id of `ids`. A button of it that opens a window copied with it opens the copy; one that opens another opens that one still. */
function renamedNode(node: BuilderNode, ids: ReadonlyMap<string, string>, blocks: ReadonlyMap<string, BlockDefinition>): BuilderNode {
  const clone = withWindowTargets(structuredClone(node), blocks, id => ids.get(id) ?? id)
  if (clone.blockOrder) {
    clone.blocks = Object.fromEntries(clone.blockOrder.map(childId => [ids.get(childId)!, renamedNode(node.blocks![childId]!, ids, blocks)]))
    clone.blockOrder = clone.blockOrder.map(childId => ids.get(childId)!)
  }
  return clone
}

/**
 * The copy with a node copied right after it, the nodes below it and their
 * translations with it, under fresh ids (`newId`). Answers the copy and the
 * new node's id.
 */
export function duplicateNode(
  copy: BuilderWorkingCopy,
  nodeId: string,
  newId: () => string,
  blocks: ReadonlyMap<string, BlockDefinition>,
): { copy: BuilderWorkingCopy, nodeId: string } {
  const next = structuredClone(copy)
  const place = placeOf(next.draft, nodeId)
  if (!place) return { copy, nodeId }
  const ids = freshIds(place.node, nodeId, newId, blocks)
  const id = ids.get(nodeId)!
  place.order.splice(place.order.indexOf(nodeId) + 1, 0, id)
  if (place.parent) place.parent.blocks![id] = renamedNode(place.node, ids, blocks)
  else next.draft.sections[id] = renamedNode(place.node, ids, blocks)
  for (const nodes of Object.values(next.i18n)) {
    for (const [from, to] of ids) {
      if (nodes[from]) nodes[to] = structuredClone(nodes[from])
    }
  }
  return { copy: next, nodeId: id }
}

/**
 * The copy with every node, and its translations with it, under a fresh id
 * (`newId`): what a new document made of another's sections holds, since a node
 * of the editor is found by its id alone.
 */
export function withFreshIds(copy: BuilderWorkingCopy, newId: () => string, blocks: ReadonlyMap<string, BlockDefinition>): BuilderWorkingCopy {
  const ids = new Map(copy.draft.order.flatMap(id => [...freshIds(copy.draft.sections[id]!, id, newId, blocks)]))
  return {
    draft: {
      ...structuredClone(copy.draft),
      sections: Object.fromEntries(copy.draft.order.map(id => [ids.get(id)!, renamedNode(copy.draft.sections[id]!, ids, blocks)])),
      order: copy.draft.order.map(id => ids.get(id)!),
    },
    i18n: Object.fromEntries(Object.entries(copy.i18n).map(([locale, nodes]) =>
      [locale, Object.fromEntries(Object.entries(nodes).flatMap(([id, texts]) => ids.has(id) ? [[ids.get(id)!, structuredClone(texts)]] : []))])),
  }
}

/** Whether two working copies hold the same document and translations. */
export function sameWorkingCopy(a: BuilderWorkingCopy, b: BuilderWorkingCopy): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

/**
 * A draft with every node brought to its block's current version
 * (`upgradeNode`), which is the only version Django accepts in a save; or
 * `undefined` when a node cannot be brought there (a type this build does not
 * define, a newer version, a missing upgrade step). Such a draft cannot be
 * saved by this editor, so it is not opened.
 */
export function upgradeDraft(draft: BuilderDocument, blocks: ReadonlyMap<string, BlockDefinition>): BuilderDocument | undefined {
  const upgrade = (node: BuilderNode, id: string): BuilderNode | undefined => {
    const definition = blocks.get(builderBlockType(node))
    if (!definition) return undefined
    let current: BuilderNode
    try {
      current = upgradeNode(node, definition, id)
    }
    catch {
      return undefined
    }
    if (!current.blockOrder) return current
    const children = current.blockOrder.map(childId => [childId, upgrade(current.blocks![childId]!, childId)] as const)
    if (children.some(([, child]) => child === undefined)) return undefined
    return { ...current, blocks: Object.fromEntries(children) as Record<string, BuilderNode> }
  }
  const sections = draft.order.map(id => [id, upgrade(draft.sections[id]!, id)] as const)
  if (sections.some(([, section]) => section === undefined)) return undefined
  return { ...draft, sections: Object.fromEntries(sections) as Record<string, BuilderNode> }
}

/**
 * A stored overlay as the draft `upgradeDraft` makes of `draft` reads it (`draft`
 * is the stored one, so a node's upgrade can run again for each language). A
 * document's own settings and an entry for no node have no upgrade, so they stay;
 * a node or a language left with no translation goes.
 */
export function upgradeOverlay(draft: BuilderDocument, overlay: BuilderOverlay, blocks: ReadonlyMap<string, BlockDefinition>): BuilderOverlay {
  const nodes = new Map(allNodes(draft).map(({ id, node }) => [id, node]))
  return Object.fromEntries(Object.entries(overlay).flatMap(([locale, perNode]) => {
    const translated = Object.entries(perNode).flatMap(([nodeId, translations]) => {
      const node = nodes.get(nodeId)
      const definition = node && blocks.get(builderBlockType(node))
      const upgraded = definition ? upgradeNodeTranslations(node, nodeId, definition, translations, blocks) : { [nodeId]: translations }
      return Object.entries(upgraded).filter(([, entries]) => Object.keys(entries).length > 0)
    })
    return translated.length === 0 ? [] : [[locale, Object.fromEntries(translated)] as const]
  })) as BuilderOverlay
}

/**
 * The sections two versions of a document disagree on, in the order the
 * first lists them, then the ones only the second has: added, removed, or
 * changed anywhere inside (settings, blocks, translations).
 */
export function changedSections(mine: BuilderWorkingCopy, theirs: BuilderWorkingCopy): string[] {
  const ids = [...new Set([...mine.draft.order, ...theirs.draft.order])]
  return ids.filter(id => builderNodeFingerprint(mine, id) !== builderNodeFingerprint(theirs, id))
}

/**
 * What a node holds as the editor shows it: its settings, everything below it
 * and the translations of all of those. Two copies of a node with the same
 * fingerprint are the same node; a node the copy does not have has none of its
 * own, so it differs from any node that exists.
 */
export function builderNodeFingerprint(copy: BuilderWorkingCopy, nodeId: string): string {
  const node = placeOf(copy.draft, nodeId)?.node
  const ids = builderSubtreeIds(copy.draft, nodeId)
  const translations = Object.entries(copy.i18n).map(([locale, nodes]) => [locale, ids.map(id => nodes[id])])
  return JSON.stringify([node, translations])
}

/** The ids of a node and every node below it, depth first; none for a node the document does not have. */
export function builderSubtreeIds(draft: BuilderDocument, nodeId: string): string[] {
  const node = placeOf(draft, nodeId)?.node
  return node ? subtree(node, nodeId).map(({ id }) => id) : []
}

/**
 * The copy with the children of `parentId` (the sections of the document
 * without one) listed in `order`, which names each of them once. A move of
 * several at once, which `moveNode` does one at a time.
 */
export function setNodeOrder(copy: BuilderWorkingCopy, parentId: string | undefined, order: readonly string[]): BuilderWorkingCopy {
  const next = structuredClone(copy)
  if (parentId === undefined) {
    next.draft.order = [...order]
    return next
  }
  const parent = placeOf(next.draft, parentId)?.node
  if (!parent) return copy
  parent.blockOrder = [...order]
  return next
}

/** Every node of a document, sections and blocks, depth first, each with the id of the node it is in (none for a section). */
export function builderDocumentNodes(draft: BuilderDocument): Array<{ id: string, node: BuilderNode, parentId?: string }> {
  const walk = (id: string, node: BuilderNode, parentId?: string): Array<{ id: string, node: BuilderNode, parentId?: string }> => [
    { id, node, parentId },
    ...(node.blockOrder ?? []).flatMap(childId => walk(childId, node.blocks![childId]!, id)),
  ]
  return draft.order.flatMap(id => walk(id, draft.sections[id]!))
}

/** Whether a node of a document is drawn: neither it nor anything it stands in is hidden. */
export function builderNodeShown(draft: BuilderDocument, nodeId: string): boolean {
  const nodes = new Map(builderDocumentNodes(draft).map(entry => [entry.id, entry]))
  for (let at = nodes.get(nodeId); at; at = at.parentId === undefined ? undefined : nodes.get(at.parentId)) if (at.node.disabled) return false
  return nodes.has(nodeId)
}

/** A setting's value by its path (`prompt.title`), or `undefined` when the node does not hold one. */
export function settingAt(settings: Readonly<Record<string, unknown>>, path: string): unknown {
  return settingAtKeys(settings, path.split('.'))
}

/** A setting's value by its keys (`['prompt', 'title']`, a pointer's segments), or `undefined` when the node does not hold one. */
export function settingAtKeys(settings: Readonly<Record<string, unknown>>, keys: readonly string[]): unknown {
  return keys.reduce<unknown>((value, key) =>
    typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>)[key] : undefined, settings)
}

/**
 * The copy with one setting of a node changed, by its path (`prompt.title`).
 * `undefined`, an empty text and an empty list take the setting out, so the
 * section component falls back to its own default; an object left with no
 * settings goes with it.
 */
export function setNodeSetting(copy: BuilderWorkingCopy, nodeId: string, path: string, value: unknown): BuilderWorkingCopy {
  const next = structuredClone(copy)
  const place = placeOf(next.draft, nodeId)
  if (!place) return copy
  const keys = path.split('.')
  const empty = value === undefined || value === '' || (Array.isArray(value) && value.length === 0)
  const write = (settings: Record<string, unknown>, depth: number): Record<string, unknown> => {
    const key = keys[depth]!
    const rest = Object.fromEntries(Object.entries(settings).filter(([name]) => name !== key))
    if (depth === keys.length - 1) return empty ? rest : { ...settings, [key]: structuredClone(value) }
    const child = settings[key]
    const inner = write(typeof child === 'object' && child !== null && !Array.isArray(child) ? child as Record<string, unknown> : {}, depth + 1)
    return Object.keys(inner).length === 0 ? rest : { ...settings, [key]: inner }
  }
  place.node.settings = write(place.node.settings, 0)
  return next
}

/**
 * Where a new node goes: inside `parentId` (a section or a block), or at the
 * top of the document without one, before the node now at `index` (the end
 * when it is past the last).
 */
export interface BuilderInsertPoint {
  parentId?: string
  index: number
}

/** The copy with `node` added as `nodeId` at `at`; the copy it was given when `at` names no parent it has. */
export function insertNode(copy: BuilderWorkingCopy, at: BuilderInsertPoint, nodeId: string, node: BuilderNode): BuilderWorkingCopy {
  const next = structuredClone(copy)
  if (at.parentId === undefined) {
    next.draft.sections[nodeId] = structuredClone(node)
    next.draft.order.splice(Math.min(at.index, next.draft.order.length), 0, nodeId)
    return next
  }
  const parent = placeOf(next.draft, at.parentId)?.node
  if (!parent) return copy
  parent.blocks = { ...parent.blocks, [nodeId]: structuredClone(node) }
  parent.blockOrder = [...(parent.blockOrder ?? [])]
  parent.blockOrder.splice(Math.min(at.index, parent.blockOrder.length), 0, nodeId)
  return next
}

/**
 * The copy with a node, everything below it and its translations (which are
 * keyed by id, so they stay) taken out of its parent and put at `at`, among
 * the children of another node or the sections of the document. The copy it
 * was given when the node or the place does not exist, or the place is the
 * node itself or inside it (a node cannot go into its own subtree).
 */
export function relocateNode(copy: BuilderWorkingCopy, nodeId: string, at: BuilderInsertPoint): BuilderWorkingCopy {
  const from = placeOf(copy.draft, nodeId)
  if (!from) return copy
  if (at.parentId !== undefined && (!placeOf(copy.draft, at.parentId) || subtree(from.node, nodeId).some(({ id }) => id === at.parentId))) return copy
  const next = structuredClone(copy)
  const place = placeOf(next.draft, nodeId)!
  const node = place.node
  place.order.splice(place.order.indexOf(nodeId), 1)
  if (place.parent) {
    place.parent.blocks = Object.fromEntries(Object.entries(place.parent.blocks!).filter(([id]) => id !== nodeId))
    if (place.parent.blockOrder!.length === 0) {
      delete place.parent.blocks
      delete place.parent.blockOrder
    }
  }
  else {
    next.draft.sections = Object.fromEntries(Object.entries(next.draft.sections).filter(([id]) => id !== nodeId))
  }
  return insertNode(next, at, nodeId, node)
}

/** Why the library shows a block it cannot add there now. */
export type BuilderLibraryRefusal = 'feature' | 'perTemplate' | 'full' | 'most' | 'lists'

export interface BuilderLibraryOffer {
  definition: BlockDefinition
  /** Set when the block is shown but cannot be added: why. */
  refusal?: BuilderLibraryRefusal
  /** How many levels a node may take there, itself one of them. */
  room: number
}

/** How many levels a node takes: itself, and what it holds. */
export const builderNodeLevels = (node: BuilderNode): number => 1 + Math.max(0, ...Object.values(node.blocks ?? {}).map(builderNodeLevels))

/**
 * What the add-section library offers at `at` in the document `documentKey`:
 * the blocks that may sit there, and of those, the ones that cannot be added
 * now, with why. A section (no parent) of a type that may sit at the top of
 * this document (`builderPlacementAllowed`); a block of a type its parent
 * takes, while nesting is allowed that deep, its own parts included. Only a block with a preset to
 * insert is offered, and a deprecated one never is, nor a page's
 * working part (`anchorOf`): its page holds it always, and no other takes it; a section group's (`groupAnchor`) is left out the same way.
 *
 * Shown but refused: a block whose store feature is off (`featureOn`), one
 * the document already holds as many of as its `maxPerTemplate`, every
 * block when the parent holds its `maxBlocks`, one of which it holds its `most`, and one whose preset's lists
 * would take the document past `DATA_LIMITS.maxQueriesPerDocument`
 * (`builderListCount`). Django checks all of it again
 * on save; this is what the merchant is offered.
 */
export function builderLibraryOffers(
  copy: BuilderWorkingCopy,
  documentKey: string,
  at: Pick<BuilderInsertPoint, 'parentId'>,
  blocks: ReadonlyMap<string, BlockDefinition>,
  featureOn: (feature: StoreFeatureName) => boolean,
): BuilderLibraryOffer[] {
  const parent = at.parentId === undefined ? undefined : ancestryOf(copy.draft, at.parentId, blocks)
  if (at.parentId !== undefined && !parent) return []
  /** How many levels a new node of a block takes: itself, and the parts and children it arrives with. */
  const levelsOf = (definition: BlockDefinition): number => {
    let sample = 0
    return builderNodeLevels(builderPresetNode(definition, BUILDER_DEFAULT_PRESET, blocks, () => undefined, 'sample', () => String(++sample)))
  }
  const room = parent ? parent.depthLimit - parent.childLevel + 1 : BUILDER_MAX_NODE_DEPTH
  const candidates = [...blocks.values()].filter(definition => !definition.deprecated && definition.anchorOf === undefined && definition.type !== builderDocumentAnchor(documentKey) && definition.presets?.length && (parent
    ? definition.kinds.includes('block') && parent.definition.children.allowed.includes(definition.type) && levelsOf(definition) <= room
    : definition.kinds.includes('section') && builderPlacementAllowed(definition, documentKey)))
  const present = allNodes(copy.draft).map(({ node }) => builderBlockType(node))
  const full = parent?.definition.limits.maxBlocks !== undefined && (parent.node.blockOrder?.length ?? 0) >= parent.definition.limits.maxBlocks
  const lists = builderListCount(Object.values(copy.draft.sections), blocks)
  /**
   * The lists a block brings: those its preset fills in. The text does not
   * change the count; each child needs an id of its own, or siblings keyed
   * by the same id would overwrite one another and go uncounted.
   */
  const listsOf = (definition: BlockDefinition) => {
    let sample = 0
    return builderListCount([builderPresetNode(definition, BUILDER_DEFAULT_PRESET, blocks, () => undefined, 'sample', () => String(++sample))], blocks)
  }
  return candidates.map((definition) => {
    const limit = definition.limits.maxPerTemplate
    const refusal: BuilderLibraryRefusal | undefined = definition.feature && !featureOn(definition.feature)
      ? 'feature'
      : full
        ? 'full'
        : parent && hasMost(parent.node, parent.definition, definition.type)
          ? 'most'
          : limit !== undefined && present.filter(type => type === definition.type).length >= limit
            ? 'perTemplate'
            : lists + listsOf(definition) > DATA_LIMITS.maxQueriesPerDocument ? 'lists' : undefined
    return refusal ? { definition, room, refusal } : { definition, room }
  })
}

/**
 * A node with what decides how deep below it a block may sit: its level (a
 * section is 1), the level its children would be, and the deepest level its
 * ancestors allow, as `parseDocument` counts it.
 */
function ancestryOf(draft: BuilderDocument, nodeId: string, blocks: ReadonlyMap<string, BlockDefinition>) {
  const walk = (order: readonly string[], map: Record<string, BuilderNode>, depth: number, depthLimit: number): { node: BuilderNode, definition: BlockDefinition, childLevel: number, depthLimit: number } | undefined => {
    for (const id of order) {
      const node = map[id]
      const definition = node && blocks.get(builderBlockType(node))
      if (!node || !definition) continue
      const limit = Math.min(depthLimit, depth + (definition.children.maxDepth ?? BUILDER_MAX_NODE_DEPTH))
      if (id === nodeId) return { node, definition, childLevel: depth + 1, depthLimit: limit }
      const below = node.blockOrder && walk(node.blockOrder, node.blocks ?? {}, depth + 1, limit)
      if (below) return below
    }
    return undefined
  }
  return walk(draft.order, draft.sections, 1, BUILDER_MAX_NODE_DEPTH)
}

/** Where a node sits: its parent's id (none for a section) and its index among its siblings; `undefined` for a node the copy does not hold. */
export function builderNodePosition(copy: BuilderWorkingCopy, nodeId: string): BuilderInsertPoint | undefined {
  const walk = (order: readonly string[], map: Record<string, BuilderNode>, parentId?: string): BuilderInsertPoint | undefined => {
    for (const [index, id] of order.entries()) {
      if (id === nodeId) return parentId === undefined ? { index } : { parentId, index }
      const node = map[id]
      const below = node?.blockOrder && walk(node.blockOrder, node.blocks ?? {}, id)
      if (below) return below
    }
    return undefined
  }
  return walk(copy.draft.order, copy.draft.sections)
}

/**
 * The working copy a stored document or version holds, as this build can open
 * and save it whole: its `draft` read by its structure (`ZodBuilderDraft`) and
 * brought to the current version of every block (`upgradeDraft`), its overlay
 * by `ZodBuilderOverlay` and moved with those upgrades (`upgradeOverlay`), so a
 * save never names a setting the block no longer has. `undefined` when it is
 * not one (written by a build with another format): the editor then does not
 * open it rather than half-draw it and save it back mangled. `key` names the
 * document in the log.
 */
export function readBuilderWorkingCopy(key: string, draft: unknown, i18n: unknown): BuilderWorkingCopy | undefined {
  const parsedDraft = ZodBuilderDraft.safeParse(draft)
  const parsedOverlay = ZodBuilderOverlay.safeParse(i18n)
  const upgraded = parsedDraft.success ? upgradeDraft(parsedDraft.data, builderEditorBlocks) : undefined
  if (!upgraded || !parsedOverlay.success) {
    log.error({
      action: 'builder:document_unreadable',
      document: key,
      issues: [...(parsedDraft.error?.issues ?? []), ...(parsedOverlay.error?.issues ?? [])].map(({ path, code }) => ({ path, code })),
      upgraded: upgraded !== undefined,
    })
    return undefined
  }
  return { draft: upgraded, i18n: upgradeOverlay(parsedDraft.data!, parsedOverlay.data, builderEditorBlocks) }
}
