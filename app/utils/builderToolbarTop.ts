/**
 * Where the toolbar of what is selected on the editor's preview stands, from
 * the top of a pane `room` high: above it, else under it, so it covers nothing
 * of it (the names of its tabs); inside it only when there is room for neither.
 */
export function builderToolbarTop({ top, height }: { top: number, height: number }, room: number): number {
  const { height: own, gap } = BUILDER_CANVAS_TOOLBAR
  const above = top - own - gap
  if (above >= 0) return above
  const below = top + height + gap
  return below >= 0 && below + own <= room ? below : Math.max(top, 0) + gap
}
