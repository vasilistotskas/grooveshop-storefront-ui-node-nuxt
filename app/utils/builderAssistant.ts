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
 * only some of the settings (`editor.designSettings`), or a static part whose
 * slot offers only some (`editor.partSettings`), offers only those.
 */
export function builderAssistantCapabilities(
  definition: BlockDefinition,
  design?: string | null,
  part?: BuilderStaticPartContext,
): BuilderAssistantCapability[] {
  const fields = flattenSettingsFields(builderSettingsFields(definition, design, part))
  const translatable = fields.some(field =>
    definition.translatable.some(pointer => pointer === field.pointer || pointer.startsWith(`${field.pointer}/`)))
  const capabilities: Array<[BuilderAssistantCapability, boolean]> = [
    ['text', translatable],
    ['media', fields.some(field => field.kind === 'media')],
    ['links', fields.some(field => field.kind === 'link')],
    ['order', definition.children.allowed.length > 0 || fields.some(field => field.kind === 'list')],
  ]
  return capabilities.flatMap(([capability, offered]) => offered ? [capability] : [])
}

/** The asks suggested for the whole page, in the order the panel lists them. */
const PAGE_ASKS: readonly BuilderAssistantAsk[] = [
  { key: 'pageReview', icon: 'i-lucide-list-checks', mode: 'change' },
  { key: 'pageShorter', icon: 'i-lucide-scissors', mode: 'change' },
  { key: 'pageTranslate', icon: 'i-lucide-languages', mode: 'change' },
  { key: 'pageAltText', icon: 'i-lucide-text-quote', mode: 'change' },
]

/**
 * The asks suggested for the whole page: every section of it at once. Each
 * is a change the person reviews field by field, as a section's are; ideas
 * need a section, so the page offers none. Missing translations only for a
 * store that serves more than one language.
 */
export function builderAssistantPageAsks(multilingual: boolean): BuilderAssistantAsk[] {
  return PAGE_ASKS.filter(ask => ask.key !== 'pageTranslate' || multilingual)
}

/** The asks suggested for a block, in the order the prompt lists them. */
export function builderAssistantAsks(
  definition: BlockDefinition,
  design?: string | null,
  part?: BuilderStaticPartContext,
): BuilderAssistantAsk[] {
  return builderAssistantCapabilities(definition, design, part).flatMap(capability => ASKS[capability])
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
    | { kind: 'added', id: string, nodeId: string, parentId?: string, index: number, section?: string }
    | { kind: 'moved', id: string, nodeId: string, parentId?: string, index: number, section?: string }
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

const underSetting = (name: string) => (pointer: string) => parsePointer(pointer)[0] === name

/** What a language's overlay holds for one setting of a node. */
function sliceOf(copy: BuilderWorkingCopy, locale: string, nodeId: string, name: string): BuilderAssistantSlice {
  return Object.fromEntries(Object.entries(copy.i18n[locale]?.[nodeId] ?? {}).filter(([pointer]) => underSetting(name)(pointer)))
}

/** The ids a copy lists under `parentId` (the sections of the document without one). */
const childIds = (copy: BuilderWorkingCopy, parentId: string | undefined): string[] =>
  parentId === undefined ? copy.draft.order : findBuilderNode(copy.draft, parentId)?.blockOrder ?? []

/**
 * The ids of the static parts the node `id` holds in `copy` (`BlockConfig.static`).
 * A part is its section's own: made with it, never added, moved or removed
 * alone, so it is no change of its own; only its settings and visibility are.
 */
function staticPartIds(copy: BuilderWorkingCopy, id: string, blocks: ReadonlyMap<string, BlockDefinition>): string[] {
  const node = findBuilderNode(copy.draft, id)
  const slots = node ? Object.keys(blocks.get(builderBlockType(node))?.static ?? {}) : []
  return slots.map(slot => staticChildId(id, slot)).filter(partId => node?.blocks?.[partId])
}

/**
 * What the assistant's `proposed` copy changes in the person's `current`
 * one: every setting (with its translations, in every language), whether a
 * node is hidden, which nodes were added (the copy has no such id) or removed
 * (the proposal has none), which were moved to another parent (with everything
 * below them), and the order of the nodes both copies list under one parent.
 * Nothing for what is the same, nor for the working part of the page or the
 * section group `documentKey` (`builderDocumentAnchor`) hidden, taken out, put in
 * again, put inside another section, or moved where it stays first: Django
 * refuses a document without it once and shown, so it is no offer to make.
 * What is not taken from the proposal is not taken in part either: nothing in a
 * second working part, nor under an id the proposal gives another block, is a
 * change, and what a working part it leaves out holds stays. A setting is `translatable` when its
 * block (or the document's root) writes it per language: only those carry
 * translations; any other is one value, the same in every language.
 */
export function builderAssistantChanges(
  documentKey: string,
  current: BuilderWorkingCopy,
  proposed: BuilderWorkingCopy,
  { blocks = builderEditorBlocks, documentTranslatable = [] }: {
    blocks?: ReadonlyMap<string, BlockDefinition>
    /** The pointers of the document's own settings that are written per language (its kind's root). */
    documentTranslatable?: readonly string[]
  } = {},
): BuilderAssistantChange[] {
  const changes: BuilderAssistantChange[] = []
  const anchor = builderDocumentAnchor(documentKey)
  const isAnchor = (node: BuilderNode) => builderBlockType(node) === anchor
  const before = new Map(builderDocumentNodes(current.draft).map(entry => [entry.id, entry]))
  const after = new Map(builderDocumentNodes(proposed.draft).map(entry => [entry.id, entry]))
  const locales = [...new Set([...Object.keys(current.i18n), ...Object.keys(proposed.i18n)])]
  const partsOf = (copy: BuilderWorkingCopy, nodes: typeof before) => new Set([...nodes.keys()].flatMap(id => staticPartIds(copy, id, blocks)))
  const partsBefore = partsOf(current, before)
  const partsAfter = partsOf(proposed, after)

  /** Whether the proposal has another block under the id of one of the person's. */
  const isAnother = (id: string): boolean => before.has(id) && after.has(id) && builderBlockType(before.get(id)!.node) !== builderBlockType(after.get(id)!.node)
  /** Whether nothing is taken of a node the proposal holds: a second working part, another block under a known id, or one inside either. */
  const isRefused = (id: string | undefined): boolean => {
    const entry = id === undefined ? undefined : after.get(id)
    return entry !== undefined && (isAnother(entry.id) || (isAnchor(entry.node) && !before.has(entry.id)) || isRefused(entry.parentId))
  }
  /** Whether a node of the person's stays as it is though the proposal lacks it: a working part, one the proposal has another block for, or one inside either. */
  const isKept = (id: string | undefined): boolean => {
    const entry = id === undefined ? undefined : before.get(id)
    return entry !== undefined && (isAnother(entry.id) || (isAnchor(entry.node) && !after.has(entry.id)) || isKept(entry.parentId))
  }

  /** The added section a node is put under through one of its static parts, which come with the section and are no change of their own. */
  const sectionOf = (parentId: string | undefined): string | undefined => {
    const holder = parentId === undefined || !partsAfter.has(parentId) ? undefined : after.get(parentId)?.parentId
    return holder !== undefined && !before.has(holder) ? holder : undefined
  }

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
    const overlaid = [current, proposed].flatMap(copy => locales.flatMap(locale => Object.keys(copy.i18n[locale]?.[nodeId] ?? {}).flatMap(pointer => parsePointer(pointer).slice(0, 1))))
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
    if (isRefused(id)) continue
    const was = before.get(id)
    const index = childIds(proposed, entry.parentId).indexOf(id)
    if (!was) {
      // A part of an added section comes with it (`applyBuilderAssistantChanges`).
      if (partsAfter.has(id) && entry.parentId !== undefined && !before.has(entry.parentId)) continue
      changes.push({ kind: 'added', id: `added:${id}`, nodeId: id, parentId: entry.parentId, index, section: sectionOf(entry.parentId) })
      continue
    }
    if (was.parentId !== entry.parentId && !isAnchor(entry.node)) changes.push({ kind: 'moved', id: `moved:${id}`, nodeId: id, parentId: entry.parentId, index, section: sectionOf(entry.parentId) })
    changes.push(...settingChanges(id))
    if ((was.node.disabled === true) !== (entry.node.disabled === true) && !isAnchor(entry.node)) {
      changes.push({ kind: 'visibility', id: `visibility:${id}`, nodeId: id, hidden: entry.node.disabled === true })
    }
  }
  for (const id of before.keys()) {
    // A part goes with its section and is never taken out of one that stays.
    if (!after.has(id) && !partsBefore.has(id) && !isKept(id)) changes.push({ kind: 'removed', id: `removed:${id}`, nodeId: id })
  }

  const parents = [undefined, ...new Set([...before.values(), ...after.values()].flatMap(({ parentId }) => parentId === undefined ? [] : [parentId]))]
  for (const parentId of parents) {
    const was = childIds(current, parentId)
    const now = childIds(proposed, parentId)
    if (isRefused(parentId)) continue
    const common = (list: readonly string[], other: readonly string[]) => list.filter(id => other.includes(id)
      && before.get(id)?.parentId === after.get(id)?.parentId && !builderAnchorRule(documentKey, current.draft, id).staysFirst)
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

/**
 * `current` with the `changes` the person kept applied, read from the
 * assistant's `proposed` copy for what a change adds. Each change is applied
 * to the copy the person holds NOW, so what they edited elsewhere stays, and
 * every node keeps exactly one parent:
 * - a node is placed parent first: an added node (alone: what is below it is
 *   its own additions) or a moved one (with everything below it as the
 *   person's copy has it, translations included); an id the copy holds already
 *   is never added, and a node is never moved into its own subtree;
 * - settings and visibility apply to nodes the copy holds;
 * - removals come last, so a node moved out of a removed one is not lost;
 * - a parent that gained nodes, or whose order is kept, is arranged as the
 *   proposal lists it: kept order changes as proposed (a node only the
 *   person's copy has stays after the one it followed), arrivals after their
 *   proposed predecessor among the nodes already there;
 * - a working part that leads its page stays first (`withLeadingAnchor`), as the
 *   page draws it and the editor holds it, wherever the proposal has it.
 */
export function applyBuilderAssistantChanges(
  documentKey: string,
  current: BuilderWorkingCopy,
  proposed: BuilderWorkingCopy,
  changes: readonly BuilderAssistantChange[],
  { blocks = builderEditorBlocks }: { blocks?: ReadonlyMap<string, BlockDefinition> } = {},
): BuilderWorkingCopy {
  let copy = current
  const proposedNodes = new Map(builderDocumentNodes(proposed.draft).map(entry => [entry.id, entry]))
  const depthOf = (id: string): number => {
    const parentId = proposedNodes.get(id)?.parentId
    return parentId === undefined ? 0 : 1 + depthOf(parentId)
  }
  const arrivals = new Map<string | undefined, Set<string>>()
  const placements = changes.filter(change => change.kind === 'added' || change.kind === 'moved').toSorted((a, b) => depthOf(a.nodeId) - depthOf(b.nodeId) || a.index - b.index)
  for (const change of placements) {
    const at = { parentId: change.parentId, index: Number.MAX_SAFE_INTEGER }
    if (change.kind === 'added') {
      const proposedNode = proposedNodes.get(change.nodeId)?.node
      if (!proposedNode || findBuilderNode(copy.draft, change.nodeId)) continue
      const alone = structuredClone(proposedNode)
      delete alone.blocks
      delete alone.blockOrder
      copy = insertNode(copy, at, change.nodeId, alone)
      if (!findBuilderNode(copy.draft, change.nodeId)) continue
      // The section's static parts come with it, as the proposal has them.
      const parts = staticPartIds(proposed, change.nodeId, blocks)
      for (const partId of parts) {
        // The part alone: what an open slot holds is offered node by node, each kept or declined on its own.
        const shell = structuredClone(proposedNodes.get(partId)!.node)
        delete shell.blocks
        delete shell.blockOrder
        copy = insertNode(copy, { parentId: change.nodeId, index: Number.MAX_SAFE_INTEGER }, partId, shell)
      }
      const overlay = structuredClone(copy)
      for (const [locale, nodes] of Object.entries(proposed.i18n)) {
        for (const id of [change.nodeId, ...parts]) {
          if (nodes[id]) overlay.i18n[locale] = { ...overlay.i18n[locale], [id]: nodes[id]! }
        }
      }
      copy = overlay
    }
    else {
      copy = relocateNode(copy, change.nodeId, at)
      if (builderNodePosition(copy, change.nodeId)?.parentId !== change.parentId) continue
    }
    arrivals.set(change.parentId, (arrivals.get(change.parentId) ?? new Set()).add(change.nodeId))
  }
  for (const change of changes) {
    if (change.kind === 'setting') {
      if (change.nodeId === BUILDER_DOCUMENT_NODE_ID) {
        copy = withTranslations(withDocumentSetting(copy, change.name, change.after), change.nodeId, change.name, change.translations)
      }
      else if (findBuilderNode(copy.draft, change.nodeId)) {
        copy = withTranslations(setNodeSetting(copy, change.nodeId, change.name, change.after), change.nodeId, change.name, change.translations)
      }
    }
    else if (change.kind === 'visibility') {
      copy = setNodeHidden(copy, change.nodeId, change.hidden)
    }
  }
  for (const change of changes) {
    if (change.kind === 'removed') copy = removeNode(copy, change.nodeId)
  }
  const orderKept = new Set(changes.flatMap(change => change.kind === 'order' ? [change.parentId] : []))
  for (const parentId of new Set([...arrivals.keys(), ...orderKept])) {
    copy = arrangeChildren(copy, proposed, parentId, arrivals.get(parentId) ?? new Set(), orderKept.has(parentId))
  }
  return withLeadingAnchor(documentKey, copy)
}

/**
 * The children of `parentId` in the order the proposal lists them, as far as
 * the copy holds them. With the proposal's order kept, every node is where the
 * proposal puts it; otherwise the nodes already there keep their order and the
 * `arrivals` go after their predecessor in the proposal. A node only the
 * person's copy has stays after the one it followed.
 */
function arrangeChildren(copy: BuilderWorkingCopy, proposed: BuilderWorkingCopy, parentId: string | undefined, arrivals: ReadonlySet<string>, orderKept: boolean): BuilderWorkingCopy {
  const now = childIds(copy, parentId)
  const proposedOrder = childIds(proposed, parentId)
  if (orderKept) {
    const placed = proposedOrder.filter(id => now.includes(id))
    for (const [index, id] of now.entries()) {
      if (placed.includes(id)) continue
      const before = now[index - 1]
      placed.splice(before === undefined ? 0 : placed.indexOf(before) + 1, 0, id)
    }
    return setNodeOrder(copy, parentId, placed)
  }
  const result = now.filter(id => !arrivals.has(id))
  for (const [index, id] of proposedOrder.entries()) {
    if (!arrivals.has(id) || !now.includes(id)) continue
    const predecessor = proposedOrder.slice(0, index).findLast(other => result.includes(other))
    result.splice(predecessor === undefined ? 0 : result.indexOf(predecessor) + 1, 0, id)
  }
  return setNodeOrder(copy, parentId, result)
}

/**
 * The change a kept `change` waits for: a node put under a node the assistant
 * adds (`added`, `moved`) has nowhere to go until that addition is kept. The
 * addition among `changes` (the section, for a node put under one of its static
 * parts), which are those not yet kept or undone; none for
 * any other change or when the parent is already there.
 */
export function builderAssistantNeeds(change: BuilderAssistantChange, changes: readonly BuilderAssistantChange[]): Extract<BuilderAssistantChange, { kind: 'added' }> | undefined {
  if ((change.kind !== 'added' && change.kind !== 'moved') || change.parentId === undefined) return undefined
  return changes.find((other): other is Extract<BuilderAssistantChange, { kind: 'added' }> => other.kind === 'added' && other.nodeId === (change.section ?? change.parentId))
}

/**
 * `ids` and every change that waits, however far down, for an addition among
 * them: declining a section declines what goes into it (its children, and what
 * is put under its static parts), which has nowhere to go without it.
 */
export function builderAssistantWithDependents(ids: readonly string[], changes: readonly BuilderAssistantChange[]): string[] {
  const all = new Set(ids)
  for (let grew = true; grew;) {
    grew = false
    for (const change of changes) {
      if (all.has(change.id) || (change.kind !== 'added' && change.kind !== 'moved')) continue
      const holder = change.section ?? change.parentId
      if (holder !== undefined && all.has(`added:${holder}`)) {
        all.add(change.id)
        grew = true
      }
    }
  }
  return [...all]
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
