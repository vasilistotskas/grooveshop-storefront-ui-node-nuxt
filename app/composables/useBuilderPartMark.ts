import type { InjectionKey } from 'vue'

const ON_CANVAS: InjectionKey<boolean> = Symbol('builder-canvas-part-mark')

/** Enables static-part node marks inside a section on the editor's preview (`PageSection/Renderer`). */
export function provideBuilderPartMark(): void {
  provide(ON_CANVAS, true)
}

/**
 * The attributes that mark a static part on the editor's preview from the
 * `nodeId` `sectionProps` gave it (at any depth: a section's part or a child
 * block's part), which a click picks and the editor outlines
 * (`app/builder/canvas/bridge.ts` picks the innermost mark, so a part before
 * its section). Nothing off the canvas or without a `nodeId`, so a shopper's
 * markup and the design-render snapshots stay as they are.
 */
export function useBuilderPartMark(): (part: { nodeId?: string } | undefined) => Record<string, string> {
  const onCanvas = inject(ON_CANVAS, false)
  return (part) => {
    const mark: Record<string, string> = {}
    if (onCanvas && part?.nodeId) mark[BUILDER_CANVAS_NODE_ATTRIBUTE] = part.nodeId
    return mark
  }
}
