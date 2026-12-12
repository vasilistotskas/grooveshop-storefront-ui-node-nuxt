import type { InjectionKey } from 'vue'

const ON_CANVAS: InjectionKey<boolean> = Symbol('builder-canvas-mark')

/**
 * Enables node marks inside a section or a chrome document on the editor's
 * preview (`PageSection/Renderer`, the chrome renderers).
 */
export function provideBuilderMark(): void {
  provide(ON_CANVAS, true)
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
  return Object.assign(mark, { items })
}
