/**
 * Which windows of a page have something to show. `shows` says it of one, and
 * asks `opens` of every window its buttons open: a button is something to show
 * only where it leads to something. Buttons that lead to each other and to
 * nothing else have nothing, however many there are.
 *
 * Each window is looked at once, and again only when one it asked of turns out
 * to have something, so a long chain of windows costs what they hold and no more.
 */
export function windowsWithContent(windows: Iterable<string>, shows: (window: string, opens: (target: string) => boolean) => boolean): Set<string> {
  const found = new Set<string>()
  const waiting = new Map<string, Set<string>>()
  const look = (window: string) => {
    if (found.has(window)) return
    const has = shows(window, (target) => {
      if (found.has(target)) return true
      waiting.set(target, (waiting.get(target) ?? new Set()).add(window))
      return false
    })
    if (has) found.add(window)
  }
  for (const window of windows) look(window)
  // A set walked gives what is added to it meanwhile too, each once.
  for (const target of found) {
    for (const window of waiting.get(target) ?? []) look(window)
  }
  return found
}
