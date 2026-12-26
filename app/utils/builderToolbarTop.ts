/** Where something stands from the top of the pane, in its pixels. */
interface Place {
  top: number
  height: number
}

/**
 * Where the toolbar of what is selected on the editor's preview stands, from
 * the top of a pane `room` high: above it, else under it, so it covers nothing
 * of it (the names of its tabs); inside it only when there is room for neither.
 * Never over `closes`, the closing buttons of the windows open where the
 * toolbar is wide: the toolbar would take the press that closes the window.
 */
export function builderToolbarTop({ top, height }: Place, room: number, closes: readonly Place[] = []): number {
  const { height: own, gap } = BUILDER_CANVAS_TOOLBAR
  const above = top - own - gap
  const below = top + height + gap
  const free = (at: number) => closes.every(close => at + own <= close.top || at >= close.top + close.height)
  const places = [
    ...(above >= 0 ? [above] : []),
    ...(below >= 0 && below + own <= room ? [below] : []),
    Math.max(top, 0) + gap,
  ]
  return places.find(free) ?? Math.max(...closes.map(close => close.top + close.height)) + gap
}
