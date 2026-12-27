/**
 * A page's anchor in the editor: the section that is its working part (the
 * contact page's form, `builderDocumentAnchor`). A document holds it exactly
 * once and shown, which Django checks on every save, so the editor lets it be
 * moved and nothing else, and gives it to a document saved before its page
 * had one.
 */

/** The page `documentKey` as a store of the design `design` (its tenant schema) that saved none has it, or `undefined` for a page without an anchor. */
export function builderStandardPage(documentKey: string, blocks: ReadonlyMap<string, BlockDefinition>, design: string | null | undefined): BuilderWorkingCopy | undefined {
  const anchor = builderDocumentAnchor(documentKey)
  const { kind, name } = parseBuilderDocumentKey(documentKey)
  if (anchor === undefined || kind === 'group') return undefined
  return { draft: standardPageDocument(standardPageTypes(name as AnchoredPageType, design), blocks), i18n: {} }
}

/** The header or the footer in the same way, in the store's own words (`standardGroupWords`). */
export function builderStandardGroup(group: AnchoredGroup, blocks: ReadonlyMap<string, BlockDefinition>, design: string | null | undefined, words: StandardGroupWords): BuilderWorkingCopy {
  const standard = group === 'header' ? builderStandardHeader : builderStandardFooter
  return standard(groupAnchor(group), blocks, design, words)
}

/**
 * The templates the editor offers beside the documents Django lists: every
 * template of the store's design (`staticLayoutPageTypesFor`) that nobody has
 * saved. Django lists what is stored, and creates one of these with its first
 * save. Left out where the page is not served (its store feature is off,
 * `FEATURE_GATED_ROUTES`) or a page the store made under that name is drawn
 * in its place.
 */
export function builderUnsavedPages(stored: readonly string[], tenant: Pick<TenantConfig, 'features' | 'schemaName'> | null | undefined): string[] {
  const blocked = blockedFeaturePaths(tenant)
  return staticLayoutPageTypesFor(tenant?.schemaName ?? '')
    .filter(page => !stored.includes(builderDocumentKey('template', page)) && !stored.includes(builderDocumentKey('page', page)))
    .filter(page => !isFeaturePathBlocked(staticLayoutAddress(page) ?? layoutOutletPreview(page) ?? '/', blocked))
    .map(page => builderDocumentKey('template', page))
}

/**
 * The section groups nobody has saved. Every page draws a header and a footer
 * all the same, so the editor offers each as it stands; the phone's menu is
 * empty, which is the header's links. Django creates one with its first save.
 */
export function builderUnsavedGroups(stored: readonly string[]): string[] {
  return BUILDER_EDITOR_GROUPS.map(group => builderDocumentKey('group', group)).filter(key => !stored.includes(key))
}

/** The sections of a document that are its page's anchor, by id: one, once Django has accepted it. */
function anchorIds(documentKey: string, draft: BuilderDocument): string[] {
  const anchor = builderDocumentAnchor(documentKey)
  return anchor === undefined ? [] : draft.order.filter(id => builderBlockType(draft.sections[id]!) === anchor)
}

/**
 * The copy with its page's anchor: the copy itself when it holds one or its
 * page has none, else with one where the page draws a missing one
 * (`withPageAnchor`) and Django stores it (`with_anchor`,
 * `src/builder/anchors.py`), under the same id.
 */
export function withBuilderAnchor(documentKey: string, copy: BuilderWorkingCopy, blocks: ReadonlyMap<string, BlockDefinition>): BuilderWorkingCopy {
  const anchor = builderDocumentAnchor(documentKey)
  if (anchor === undefined || anchorIds(documentKey, copy.draft).length > 0) return copy
  const id = freeNodeId(anchor, new Set(builderDocumentNodes(copy.draft).map(({ id }) => id)))
  return insertNode(copy, { index: anchorOpensPage(anchor) ? 0 : copy.draft.order.length }, id, standardNode(anchor, id, blocks))
}

/**
 * The copy with an anchor that leads its page (`anchorLeadsPage`) first, where
 * the page draws it whatever the document's order; the copy itself for any
 * other. The editor keeps such a document so, for its list to say what is drawn.
 */
export function withLeadingAnchor(documentKey: string, copy: BuilderWorkingCopy): BuilderWorkingCopy {
  const anchor = builderDocumentAnchor(documentKey)
  const [held] = anchorIds(documentKey, copy.draft)
  return anchor !== undefined && held !== undefined && anchorLeadsPage(anchor) ? moveNode(copy, held, 0) : copy
}

/**
 * What may be done to a section as far as its page's anchor goes. The anchor
 * is never hidden, and never removed while it is the only one; one that is
 * hidden can be shown and a second one removed, which is how a document
 * Django refuses for either is put right.
 */
export function builderAnchorRule(documentKey: string, draft: BuilderDocument, nodeId: string): { anchor: boolean, mayHide: boolean, mayRemove: boolean } {
  const ids = anchorIds(documentKey, draft)
  if (!ids.includes(nodeId)) return { anchor: false, mayHide: true, mayRemove: true }
  return { anchor: true, mayHide: draft.sections[nodeId]!.disabled === true, mayRemove: ids.length > 1 }
}
