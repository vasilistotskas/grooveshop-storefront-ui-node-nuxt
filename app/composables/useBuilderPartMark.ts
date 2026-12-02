import type { InjectionKey } from 'vue'

const CANVAS_SECTION_ID: InjectionKey<string> = Symbol('canvas-section-id')

/** Hands a section's node id to its component, on the editor's preview only (`PageSection/Renderer`). */
export function provideCanvasSectionId(id: string): void {
  provide(CANVAS_SECTION_ID, id)
}

/**
 * The attributes that mark a static part of the section on the editor's
 * preview, by its slot: the part's node id (`staticChildId`), which a click
 * picks and the editor outlines (`app/builder/canvas/bridge.ts` picks the
 * innermost mark, so a part before its section). Nothing off the canvas, so a
 * shopper's markup and the design-render snapshots stay as they are.
 */
export function useBuilderPartMark(): (slot: string) => Record<string, string> {
  const sectionId = inject(CANVAS_SECTION_ID, undefined)
  return (slot) => {
    const mark: Record<string, string> = {}
    if (sectionId !== undefined) mark[BUILDER_CANVAS_NODE_ATTRIBUTE] = staticChildId(sectionId, slot)
    return mark
  }
}
