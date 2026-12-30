import type { MaybeComputedElementRef } from '@vueuse/core'

/**
 * Whether a design's phone menu is open. The visitor opens it with its button.
 * On the editor's preview a press picks and opens nothing, so there it is open
 * for as long as the menu itself or one of the entries it lists (`links`) is
 * picked, as a window is while something in it is (`Element/Opener`), and only
 * at a width that shows its button: a menu that follows the header lists the
 * nodes of the header's own bar.
 */
export function usePhoneMenuOpen(button: MaybeComputedElementRef, links: Readonly<Ref<NavLink[] | null>>): Ref<boolean> {
  if (useBuilderSurface() !== 'canvas') return ref(false)
  const picked = useBuilderCanvasSelection()
  const preview = useBuilderCanvasPreview()
  const { width } = useElementSize(button, undefined, { box: 'border-box' })
  return computed({
    get: () => {
      const node = picked.value?.node
      return node !== undefined && width.value > 0
        && (node === preview.value?.navigation.nodes?.mobile || !!links.value?.some(({ nodeId }) => nodeId === node))
    },
    // The pick alone decides: what closes it for a visitor does not here.
    set: () => {},
  })
}

/**
 * The panel of a phone menu that lies over the page (`USlideover`), as the
 * editor's preview needs it: it leaves the page behind it to be pressed and
 * takes no focus. While it is open, a press in it picks the store's phone menu,
 * or the header it follows, and its closing button the header, which closes it.
 * `node` is the store's phone menu, for a panel that is part of the header.
 */
export function usePhoneMenuPanel(open: Readonly<Ref<boolean>>) {
  const mark = useBuilderMark()
  const preview = useBuilderCanvasPreview()
  const onCanvas = useBuilderSurface() === 'canvas'
  const nodes = computed(() => (onCanvas && open.value && preview.value?.navigation.nodes) || {})
  const keepFocus = (event: Event) => {
    event.preventDefault()
  }
  return {
    node: computed(() => nodes.value.mobile),
    panel: computed(() => onCanvas
      ? { modal: false, transition: false, content: { ...mark({ nodeId: nodes.value.mobile ?? nodes.value.header }), onOpenAutoFocus: keepFocus, onCloseAutoFocus: keepFocus } }
      : {}),
    close: computed(() => onCanvas && open.value ? { ...mark({ nodeId: nodes.value.header }), [BUILDER_CANVAS_CLOSE_ATTRIBUTE]: '' } : {}),
  }
}
