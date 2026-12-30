/** Where something stands from the top of the pane, in its pixels. */
interface Place {
  top: number
  height: number
}

/**
 * Where the toolbar of what is selected on the editor's preview stands, from
 * the top of a pane `room` high: above it, else under it, so it covers nothing
 * of it (the names of its tabs); inside it only when there is room for neither.
 * Never over `presses`, what is to be pressed where the toolbar is wide: the
 * closing buttons of the windows open, and the place just pressed, for the
 * second press of a double click. The toolbar would take that press, and what
 * it does is not what was meant (a copy of the section). Where each of those
 * places is taken or runs past the pane, it stands beside one of `presses`,
 * above it first, or at an edge of the pane, and right against one of them where
 * no gap fits. Always whole in the pane and off them all, where the pane has a
 * place for that.
 */
export function builderToolbarTop({ top, height }: Place, room: number, presses: readonly Place[] = []): number {
  const { height: own, gap } = BUILDER_CANVAS_TOOLBAR
  const free = (at: number) => at >= 0 && at + own <= room && presses.every(place => at + own <= place.top || at >= place.top + place.height)
  const above = (place: Place) => place.top - own - gap
  const under = (place: Place) => place.top + place.height + gap
  const selected = { top, height }
  const against = presses.flatMap(place => [place.top - own, place.top + place.height])
  return [above(selected), under(selected), Math.max(top, 0) + gap, ...presses.map(above), ...presses.map(under), room - own - gap, ...against].find(free) ?? gap
}
