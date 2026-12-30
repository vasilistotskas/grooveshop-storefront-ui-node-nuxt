import type { FunctionalComponent, InjectionKey } from 'vue'

const ON_CANVAS: InjectionKey<boolean> = Symbol('builder-canvas-mark')
const IN_COPY: InjectionKey<boolean> = Symbol('builder-canvas-copy')

/**
 * Enables node marks inside a section or a chrome document on the editor's
 * preview (`PageSection/Renderer`, the chrome renderers).
 */
export function provideBuilderMark(): void {
  provide(ON_CANVAS, true)
}

/** Says that what stands in here is a copy for the eye alone (`Element/Copy`): a press on it picks its node, and its texts are typed over in the first. */
export function provideBuilderCopy(): void {
  provide(IN_COPY, true)
}

interface BuilderMarked {
  nodeId?: string
}

/**
 * The attributes that mark a node on the editor's preview from the `nodeId`
 * `sectionProps` gave it (every list child and every static part, at any
 * depth), which a click picks and the editor outlines
 * (`app/builder/canvas/bridge.ts` picks the innermost mark, so a part before
 * its section).
 *
 * `mark(node)` goes on the element that draws the node. A Nuxt UI component
 * that draws its items itself and takes no attribute for one (`UAccordion`,
 * `UTimeline`) gets `mark.items(nodes)` on the component instead: the canvas
 * reads the item drawn at each position as the node at that position, so the
 * list given has to be the one drawn, item for item. An item with no `nodeId`
 * (a generated one) keeps its place, unmarked.
 *
 * `:data-builder-text="mark.text(pointer)"` (`BUILDER_CANVAS_TEXT_ATTRIBUTE`)
 * goes on the element that draws a text setting of the node, for it to be
 * typed over there (`app/builder/canvas/textEdit.ts`): on the element whose own
 * words it is, whatever else stands in it (an icon, a part of the heading
 * marked by itself), and on each element of a text drawn as several
 * (paragraphs). A text a Nuxt UI component draws itself is marked through its
 * slot, given on the canvas alone (`mark.onCanvas`). It is one attribute and
 * no `v-bind`, which would put the element's classes in another order for
 * shoppers too.
 *
 * `mark.textOf(node, pointer)` is for a text drawn outside what marks its node
 * (the name over a progress bar, an avatar's letters beside a tab's name): it
 * names the node too, which stays outlined where `mark(node)` is.
 * `mark.tag(tag, pointer)` is the tag of a heading a component draws itself and
 * lets be chosen (`as.title`): the same element, with the mark on it.
 *
 * Nothing off the canvas or without a `nodeId`, so a shopper's markup and the
 * design-render snapshots stay as they are.
 */
export function useBuilderMark() {
  const onCanvas = inject(ON_CANVAS, false)
  const mark = (node: BuilderMarked | undefined): Record<string, string> =>
    onCanvas && node?.nodeId ? { [BUILDER_CANVAS_NODE_ATTRIBUTE]: node.nodeId } : {}
  const items = (nodes: readonly BuilderMarked[]): Record<string, string> => {
    const ids = nodes.map(({ nodeId }) => nodeId ?? '')
    return onCanvas && ids.some(Boolean) ? { [BUILDER_CANVAS_ITEMS_ATTRIBUTE]: ids.join(' ') } : {}
  }
  const inCopy = inject(IN_COPY, false)
  const text = (pointer: SettingsPointer | undefined): SettingsPointer | undefined => onCanvas && !inCopy ? pointer : undefined
  const textOf = (node: BuilderMarked | undefined, pointer: SettingsPointer): Record<string, string> =>
    node?.nodeId && text(pointer) ? { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: pointer, [BUILDER_CANVAS_TEXT_NODE_ATTRIBUTE]: node.nodeId } : {}
  const tag = (name: string, pointer: SettingsPointer): string | FunctionalComponent => text(pointer) ? markedTag(name, pointer) : name
  return Object.assign(mark, { items, text, textOf, tag, onCanvas })
}

/** One component for each tag and setting: another one at the next draw would be drawn anew, with whatever stands in it. */
const MARKED_TAGS = new Map<string, FunctionalComponent>()
function markedTag(name: string, pointer: SettingsPointer): FunctionalComponent {
  const key = `${name} ${pointer}`
  const known = MARKED_TAGS.get(key)
  if (known) return known
  const Marked: FunctionalComponent = (_, { attrs, slots }) => h(name, { ...attrs, [BUILDER_CANVAS_TEXT_ATTRIBUTE]: pointer }, slots.default?.())
  // All it is given is put on the tag above.
  Marked.inheritAttrs = false
  MARKED_TAGS.set(key, Marked)
  return Marked
}
