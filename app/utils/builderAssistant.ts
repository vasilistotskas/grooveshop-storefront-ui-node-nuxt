/**
 * What the editor's AI assistant is asked and what it answers, as pure
 * functions of working copies: the asks a block offers, the changes between
 * the copy the person holds and the one the assistant proposes, and the
 * application of the changes the person keeps. The assistant never writes: it
 * answers whole copies (`proposal`, `ideas`), and the person's Keep applies
 * what they choose through the editor's own `change`, so it has undo.
 */

/** What an ask can change, read off the selected block's own definition, never off a design's name. */
export type BuilderAssistantCapability = 'text' | 'media' | 'links' | 'order'

/** One suggested ask: its i18n key under `asks`, its icon, and what the assistant is asked to do. */
export interface BuilderAssistantAsk {
  key: string
  icon: string
  mode: BuilderAssistantMode
}

/** The asks each capability offers, in the order the prompt lists them. */
const ASKS: Record<BuilderAssistantCapability, readonly BuilderAssistantAsk[]> = {
  text: [
    { key: 'shorter', icon: 'i-lucide-scissors', mode: 'change' },
    { key: 'warmer', icon: 'i-lucide-heart', mode: 'change' },
    { key: 'ideas', icon: 'i-lucide-lightbulb', mode: 'ideas' },
  ],
  media: [
    { key: 'chooseImage', icon: 'i-lucide-images', mode: 'change' },
    { key: 'altText', icon: 'i-lucide-text-quote', mode: 'change' },
  ],
  links: [
    { key: 'link', icon: 'i-lucide-link', mode: 'change' },
  ],
  order: [
    { key: 'reorder', icon: 'i-lucide-arrow-down-up', mode: 'change' },
  ],
}

/**
 * What the settings form of a block in a store of `design` lets a person
 * change, which is what the assistant can be asked to change: text where a
 * field is translatable, images where it holds media, links where it holds a
 * link, order where the block has children or a list. A design that draws
 * only some of the settings (`editor.designSettings`) offers only those.
 */
export function builderAssistantCapabilities(definition: BlockDefinition, design?: string | null): BuilderAssistantCapability[] {
  const fields = flattenSettingsFields(builderSettingsFields(definition, design))
  const translatable = fields.some(field =>
    definition.translatable.some(pointer => pointer === field.pointer || pointer.startsWith(`${field.pointer}/`)))
  const capabilities: Array<[BuilderAssistantCapability, boolean]> = [
    ['text', translatable],
    ['media', fields.some(field => field.kind === 'media' || field.kind === 'mediaList')],
    ['links', fields.some(field => field.kind === 'link')],
    ['order', definition.children.allowed.length > 0 || fields.some(field => field.kind === 'list' || field.kind === 'mediaList')],
  ]
  return capabilities.flatMap(([capability, offered]) => offered ? [capability] : [])
}

/** The asks suggested for a block, in the order the prompt lists them. */
export function builderAssistantAsks(definition: BlockDefinition, design?: string | null): BuilderAssistantAsk[] {
  return builderAssistantCapabilities(definition, design).flatMap(capability => ASKS[capability])
}

/** A language's translations of one setting: `i18n[locale][node][pointer]` for the pointers under it. */
export type BuilderAssistantSlice = Record<string, unknown>

export interface BuilderAssistantTranslation {
  locale: string
  before: BuilderAssistantSlice
  after: BuilderAssistantSlice
}

/** One thing the assistant changed, as the person keeps or undoes it. */
export type BuilderAssistantChange
  = | { kind: 'setting', id: string, nodeId: string, name: string, translatable: boolean, before: unknown, after: unknown, translations: BuilderAssistantTranslation[] }
    | { kind: 'visibility', id: string, nodeId: string, hidden: boolean }
    | { kind: 'order', id: string, parentId?: string, before: string[], after: string[] }
    | { kind: 'added', id: string, nodeId: string, parentId?: string, index: number }
    | { kind: 'removed', id: string, nodeId: string }

/** Whether a value says nothing: a setting that holds it is absent (`setNodeSetting`). */
const isEmpty = (value: unknown): boolean => value === undefined || value === '' || (Array.isArray(value) && value.length === 0)

/**
 * Structural equality that ignores the order of an object's keys and treats
 * "nothing" (absent, an empty text, an empty list) as one value: the
 * gateway's JSON comes back with its keys sorted, and a setting the
 * assistant cleared is the same as one it never had.
 */
function sameValue(a: unknown, b: unknown): boolean {
  if (isEmpty(a) || isEmpty(b)) return isEmpty(a) && isEmpty(b)
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((value, index) => sameValue(value, b[index]))
  }
  if (typeof a === 'object' && typeof b === 'object' && a !== null && b !== null) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)])
    return [...keys].every(key => sameValue((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]))
  }
  return a === b
}

/** The settings of a node, or of the document itself (`BUILDER_DOCUMENT_NODE_ID`). */
function settingsOf(copy: BuilderWorkingCopy, nodeId: string): Record<string, unknown> {
  return nodeId === BUILDER_DOCUMENT_NODE_ID ? copy.draft.settings ?? {} : findBuilderNode(copy.draft, nodeId)?.settings ?? {}
}

const underSetting = (name: string) => (pointer: string) => pointer === `/${name}` || pointer.startsWith(`/${name}/`)

/** What a language's overlay holds for one setting of a node. */
function sliceOf(copy: BuilderWorkingCopy, locale: string, nodeId: string, name: string): BuilderAssistantSlice {
  return Object.fromEntries(Object.entries(copy.i18n[locale]?.[nodeId] ?? {}).filter(([pointer]) => underSetting(name)(pointer)))
}

/** The ids a copy lists under `parentId` (the sections of the document without one). */
const childIds = (copy: BuilderWorkingCopy, parentId: string | undefined): string[] =>
  parentId === undefined ? copy.draft.order : findBuilderNode(copy.draft, parentId)?.blockOrder ?? []

/**
 * What the assistant's `proposed` copy changes in the person's `current`
 * one: every setting (with its translations, in every language), whether a
 * node is hidden, which nodes were added or removed (a node that changed
 * its parent is both), and the order of the nodes both copies list under one
 * parent. Nothing for what is the same. A setting is `translatable` when its
 * block (or the document's root) writes it per language: only those carry
 * translations; any other is one value, the same in every language.
 */
export function builderAssistantChanges(
  current: BuilderWorkingCopy,
  proposed: BuilderWorkingCopy,
  { blocks = builderEditorBlocks, documentTranslatable = [] }: {
    blocks?: ReadonlyMap<string, BlockDefinition>
    /** The pointers of the document's own settings that are written per language (its kind's root). */
    documentTranslatable?: readonly string[]
  } = {},
): BuilderAssistantChange[] {
  const changes: BuilderAssistantChange[] = []
  const before = new Map(builderDocumentNodes(current.draft).map(entry => [entry.id, entry]))
  const after = new Map(builderDocumentNodes(proposed.draft).map(entry => [entry.id, entry]))
  const locales = [...new Set([...Object.keys(current.i18n), ...Object.keys(proposed.i18n)])]

  const translatablePointers = (nodeId: string): readonly string[] => {
    if (nodeId === BUILDER_DOCUMENT_NODE_ID) return documentTranslatable
    const node = findBuilderNode(proposed.draft, nodeId) ?? findBuilderNode(current.draft, nodeId)
    return (node && blocks.get(builderBlockType(node))?.translatable) ?? []
  }

  /** The settings of a node that differ, in the draft or in any language's overlay. */
  const settingChanges = (nodeId: string): BuilderAssistantChange[] => {
    const pointers = translatablePointers(nodeId)
    const was = settingsOf(current, nodeId)
    const now = settingsOf(proposed, nodeId)
    const overlaid = [current, proposed].flatMap(copy => locales.flatMap(locale => Object.keys(copy.i18n[locale]?.[nodeId] ?? {}).map(pointer => pointer.split('/')[1]!)))
    return [...new Set([...Object.keys(was), ...Object.keys(now), ...overlaid])].flatMap((name) => {
      const translatable = pointers.some(underSetting(name))
      const translations = (translatable ? locales : [])
        .map(locale => ({ locale, before: sliceOf(current, locale, nodeId, name), after: sliceOf(proposed, locale, nodeId, name) }))
        .filter(translation => !sameValue(translation.before, translation.after))
      return sameValue(was[name], now[name]) && translations.length === 0
        ? []
        : [{ kind: 'setting' as const, id: `setting:${nodeId}:${name}`, nodeId, name, translatable, before: was[name], after: now[name], translations }]
    })
  }

  changes.push(...settingChanges(BUILDER_DOCUMENT_NODE_ID))
  for (const [id, entry] of after) {
    const was = before.get(id)
    if (!was || was.parentId !== entry.parentId) {
      if (was) changes.push({ kind: 'removed', id: `removed:${id}`, nodeId: id })
      changes.push({ kind: 'added', id: `added:${id}`, nodeId: id, parentId: entry.parentId, index: childIds(proposed, entry.parentId).indexOf(id) })
      continue
    }
    changes.push(...settingChanges(id))
    if ((was.node.disabled === true) !== (entry.node.disabled === true)) {
      changes.push({ kind: 'visibility', id: `visibility:${id}`, nodeId: id, hidden: entry.node.disabled === true })
    }
  }
  for (const id of before.keys()) {
    if (!after.has(id)) changes.push({ kind: 'removed', id: `removed:${id}`, nodeId: id })
  }

  const parents = [undefined, ...new Set([...before.values(), ...after.values()].flatMap(({ parentId }) => parentId === undefined ? [] : [parentId]))]
  for (const parentId of parents) {
    const was = childIds(current, parentId)
    const now = childIds(proposed, parentId)
    const common = (list: readonly string[], other: readonly string[]) => list.filter(id => other.includes(id) && before.get(id)?.parentId === after.get(id)?.parentId)
    const wasCommon = common(was, now)
    const nowCommon = common(now, was)
    if (wasCommon.join() !== nowCommon.join()) {
      changes.push({ kind: 'order', id: `order:${parentId ?? BUILDER_DOCUMENT_NODE_ID}`, parentId, before: wasCommon, after: nowCommon })
    }
  }
  return changes
}

/** The copy with one setting's text in every language written as the change has it. */
function withTranslations(copy: BuilderWorkingCopy, nodeId: string, name: string, translations: readonly BuilderAssistantTranslation[]): BuilderWorkingCopy {
  const next = structuredClone(copy)
  for (const { locale, after } of translations) {
    const kept = Object.entries(next.i18n[locale]?.[nodeId] ?? {}).filter(([pointer]) => !underSetting(name)(pointer))
    const node = Object.fromEntries([...kept, ...Object.entries(after)])
    const others = Object.fromEntries(Object.entries(next.i18n[locale] ?? {}).filter(([id]) => id !== nodeId))
    const language = Object.keys(node).length === 0 ? others : { ...others, [nodeId]: node }
    const languages = Object.fromEntries(Object.entries(next.i18n).filter(([name]) => name !== locale))
    next.i18n = Object.keys(language).length === 0 ? languages : { ...languages, [locale]: language }
  }
  return next
}

/** The copy with one setting of the document itself written, or taken out when it is empty. */
function withDocumentSetting(copy: BuilderWorkingCopy, name: string, value: unknown): BuilderWorkingCopy {
  const next = structuredClone(copy)
  const settings = Object.fromEntries(Object.entries(next.draft.settings ?? {}).filter(([key]) => key !== name))
  next.draft.settings = isEmpty(value) ? settings : { ...settings, [name]: structuredClone(value) }
  return next
}

/** A node and every node below it, depth first. */
function nodeIds(id: string, node: BuilderNode): string[] {
  return [id, ...(node.blockOrder ?? []).flatMap(childId => nodeIds(childId, node.blocks![childId]!))]
}

/** The node without the blocks `keep` says no to, at any depth. */
function pruned(node: BuilderNode, keep: (id: string) => boolean): BuilderNode {
  const clone = structuredClone(node)
  const order = (node.blockOrder ?? []).filter(keep)
  delete clone.blocks
  delete clone.blockOrder
  if (order.length > 0) {
    clone.blocks = Object.fromEntries(order.map(id => [id, pruned(node.blocks![id]!, keep)]))
    clone.blockOrder = order
  }
  return clone
}

/**
 * `current` with the `changes` the person kept applied, read from the
 * assistant's `proposed` copy for what a change adds. Each change is applied
 * to the copy the person holds NOW, so what they edited elsewhere stays:
 * removals first, then additions (a node whose own addition was not kept is
 * never put back, and a node the copy has already, which is also how a move
 * whose removal was not kept looks, is not put in twice, so an id has one
 * parent), then settings, visibility and order. An order
 * lists the nodes both copies have under the parent in the order proposed,
 * the kept additions among them at their proposed places, and a node only the
 * person's copy has after the one it followed.
 */
export function applyBuilderAssistantChanges(current: BuilderWorkingCopy, proposed: BuilderWorkingCopy, changes: readonly BuilderAssistantChange[]): BuilderWorkingCopy {
  let copy = current
  for (const change of changes) {
    if (change.kind === 'removed') copy = removeNode(copy, change.nodeId)
  }
  const proposedNodes = new Map(builderDocumentNodes(proposed.draft).map(entry => [entry.id, entry]))
  const depthOf = (id: string): number => {
    const parentId = proposedNodes.get(id)?.parentId
    return parentId === undefined ? 0 : 1 + depthOf(parentId)
  }
  const keptAdded = new Set(changes.flatMap(change => change.kind === 'added' ? [change.nodeId] : []))
  const added = changes.filter(change => change.kind === 'added').toSorted((a, b) => depthOf(a.nodeId) - depthOf(b.nodeId) || a.index - b.index)
  for (const change of added) {
    const proposedNode = proposedNodes.get(change.nodeId)?.node
    if (!proposedNode || findBuilderNode(copy.draft, change.nodeId)) continue
    // A node the copy holds elsewhere moves here only with its removal kept (applied above); otherwise it stays where it is.
    const here = new Set(builderDocumentNodes(copy.draft).map(entry => entry.id))
    const node = pruned(proposedNode, id => keptAdded.has(id) && !here.has(id))
    copy = insertNode(copy, { parentId: change.parentId, index: change.index }, change.nodeId, node)
    if (!findBuilderNode(copy.draft, change.nodeId)) continue
    const overlay = structuredClone(copy)
    const own = new Set(nodeIds(change.nodeId, node))
    for (const [locale, nodes] of Object.entries(proposed.i18n)) {
      const texts = Object.fromEntries(Object.entries(nodes).filter(([id]) => own.has(id)))
      if (Object.keys(texts).length > 0) overlay.i18n[locale] = { ...overlay.i18n[locale], ...texts }
    }
    copy = overlay
  }
  for (const change of changes) {
    if (change.kind === 'setting') {
      copy = change.nodeId === BUILDER_DOCUMENT_NODE_ID
        ? withDocumentSetting(copy, change.name, change.after)
        : setNodeSetting(copy, change.nodeId, change.name, change.after)
      copy = withTranslations(copy, change.nodeId, change.name, change.translations)
    }
    else if (change.kind === 'visibility') {
      copy = setNodeHidden(copy, change.nodeId, change.hidden)
    }
  }
  for (const change of changes) {
    if (change.kind !== 'order') continue
    const now = childIds(copy, change.parentId)
    const proposedOrder = childIds(proposed, change.parentId).filter(id => now.includes(id))
    const placed = [...proposedOrder]
    for (const [index, id] of now.entries()) {
      if (proposedOrder.includes(id)) continue
      // A node the proposal does not list stays after the one it followed.
      const before = now[index - 1]
      placed.splice(before === undefined ? 0 : placed.indexOf(before) + 1, 0, id)
    }
    copy = setNodeOrder(copy, change.parentId, placed)
  }
  return copy
}

/**
 * The changes inside what the ask was about: the node and everything below it
 * (in the document as sent, and in what the assistant answered, which holds
 * the nodes it added), or every change when none was selected. The gateway
 * refuses a write outside the selected node (`outside_selection`), so none is
 * expected; one that arrives anyway is never offered, because Keep could
 * overwrite what the person edited outside the node while the assistant worked
 * (the out-of-date check watches the node alone).
 */
export function builderAssistantChangesWithin(
  changes: readonly BuilderAssistantChange[],
  base: BuilderWorkingCopy,
  proposed: BuilderWorkingCopy,
  nodeId: string | null,
): BuilderAssistantChange[] {
  if (nodeId === null) return [...changes]
  const inside = new Set([...builderSubtreeIds(base.draft, nodeId), ...builderSubtreeIds(proposed.draft, nodeId)])
  return changes.filter(change => change.kind === 'order'
    ? change.parentId !== undefined && inside.has(change.parentId)
    : inside.has(change.nodeId))
}

/**
 * What the assistant read when it was asked, to tell later whether the
 * person changed it meanwhile: the node and everything below it with its
 * translations, or the whole document when none was selected. An edit
 * elsewhere on the page does not change it.
 */
export function builderAssistantSnapshot(copy: BuilderWorkingCopy, nodeId: string | null): string {
  return nodeId === null ? JSON.stringify(copy) : builderNodeFingerprint(copy, nodeId)
}

/** The nodes of `current` the changes touch, for the preview to outline: a changed node, an added one, the parent of an order. */
export function builderAssistantChangedNodes(changes: readonly BuilderAssistantChange[]): string[] {
  const ids = changes.flatMap(change => change.kind === 'order'
    ? change.parentId ? [change.parentId] : change.after
    : change.kind === 'removed' ? [] : [change.nodeId])
  return [...new Set(ids.filter(id => id !== BUILDER_DOCUMENT_NODE_ID))]
}

/** The longest a changed value is printed in the review, in characters. */
const DISPLAY_MAX_LENGTH = 160

/**
 * A setting's value as the review prints it: a text as it is, a list of
 * texts or numbers joined, anything else as compact JSON; shortened past
 * `DISPLAY_MAX_LENGTH`. `undefined` for a value that says nothing.
 */
export function builderAssistantDisplay(value: unknown): string | undefined {
  if (isEmpty(value)) return undefined
  const text = typeof value === 'string'
    ? value
    : Array.isArray(value) && value.every(entry => typeof entry === 'string' || typeof entry === 'number')
      ? value.join(', ')
      : JSON.stringify(value)
  return text.length > DISPLAY_MAX_LENGTH ? `${text.slice(0, DISPLAY_MAX_LENGTH)}…` : text
}

/** What a language's slice of one setting reads as: the text at the setting's own pointer, else the whole slice. */
export function builderAssistantSliceDisplay(slice: BuilderAssistantSlice, name: string): string | undefined {
  return builderAssistantDisplay(Object.hasOwn(slice, `/${name}`) ? slice[`/${name}`] : Object.keys(slice).length > 0 ? slice : undefined)
}

/**
 * The day a month's budget renews, as Django wrote it in its own time zone:
 * the calendar date of `resetsAt` as it stands, never moved to the reader's
 * zone and never computed.
 */
export function builderAssistantRenewalDate(resetsAt: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${resetsAt.slice(0, 10)}T00:00:00Z`))
}
