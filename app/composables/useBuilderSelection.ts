/**
 * The selected section or block, as the editor's controls act on it: which
 * document and node it is, what it is called, whether it is hidden, and the
 * structural changes it allows (move, duplicate, hide or show, remove; a
 * page's working part only moves, or stays first, `builderAnchorRule`), each
 * already applied through the editor store, so it is recorded for undo and
 * saved. `undefined` while nothing is selected, or the selected node is gone
 * (removed, or the address names one that does not exist).
 */
export function useBuilderSelection() {
  const store = useBuilderEditorStore()
  const { selected, select } = useBuilderEditorView()
  const { nodeLabel, partLabel } = useBuilderLabels()

  const selection = computed(() => {
    const ref = selected.value
    const parsed = ref ? parseBuilderNodeRef(ref) : undefined
    const document = parsed ? store.opened[parsed.documentKey] : undefined
    const node = parsed && document ? findBuilderNode(document.copy.draft, parsed.nodeId) : undefined
    if (!parsed || !document || !node) return undefined
    const copy = document.copy
    const index = builderNodeSiblings(copy, parsed.nodeId)!.indexOf(parsed.nodeId)
    // A static part of its section: hidden or shown, never moved, copied or removed.
    const slot = builderStaticSlot(copy, parsed.nodeId, builderEditorBlocks)
    const part = slot !== undefined
    const { anchor, staysFirst, mayHide, mayRemove } = builderAnchorRule(parsed.documentKey, copy.draft, parsed.nodeId)
    return {
      ...parsed,
      label: part ? partLabel(slot) : nodeLabel(node),
      hidden: node.disabled === true,
      index,
      part,
      anchor,
      staysFirst,
      /** The section group whose working part it is: every page of the store has it, so the reasons it stays are not one page's. */
      group: anchor && parseBuilderDocumentKey(parsed.documentKey).kind === 'group' ? parseBuilderDocumentKey(parsed.documentKey).name as AnchoredGroup : undefined,
      canHide: mayHide,
      canRemove: !part && mayRemove,
      canMoveUp: !part && moveBuilderNode(parsed.documentKey, copy, parsed.nodeId, index - 1) !== copy,
      canMoveDown: !part && moveBuilderNode(parsed.documentKey, copy, parsed.nodeId, index + 1) !== copy,
      canDuplicate: canDuplicateNode(copy, parsed.nodeId, builderEditorBlocks),
    }
  })

  const copyOf = (key: string) => store.opened[key]!.copy

  function move(delta: -1 | 1): void {
    const current = selection.value
    if (current) store.move(current.documentKey, current.nodeId, current.index + delta)
  }

  function toggleHidden(): void {
    const current = selection.value
    if (current?.canHide) store.change(current.documentKey, setNodeHidden(copyOf(current.documentKey), current.nodeId, !current.hidden))
  }

  async function duplicate(): Promise<void> {
    const current = selection.value
    if (!current?.canDuplicate) return
    const { copy, nodeId } = duplicateNode(copyOf(current.documentKey), current.nodeId, () => crypto.randomUUID(), builderEditorBlocks)
    store.change(current.documentKey, copy)
    await select(builderNodeRef(current.documentKey, nodeId))
  }

  async function remove(): Promise<void> {
    const current = selection.value
    if (!current?.canRemove) return
    store.change(current.documentKey, removeNode(copyOf(current.documentKey), current.nodeId))
    await select(undefined)
  }

  return { selection, move, toggleHidden, duplicate, remove }
}
