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
 * Where each of those places is taken or runs past the pane, it stands beside
 * such a button, above it first, or at an edge of the pane. Always whole in
 * the pane, one too low for a toolbar and such a button aside.
 */
export function builderToolbarTop({ top, height }: Place, room: number, closes: readonly Place[] = []): number {
  const { height: own, gap } = BUILDER_CANVAS_TOOLBAR
  const free = (at: number) => at >= 0 && at + own <= room && closes.every(close => at + own <= close.top || at >= close.top + close.height)
  const above = (place: Place) => place.top - own - gap
  const under = (place: Place) => place.top + place.height + gap
  const selected = { top, height }
  return [above(selected), under(selected), Math.max(top, 0) + gap, ...closes.map(above), ...closes.map(under), room - own - gap].find(free) ?? gap
}
