/**
 * Gives the focus back to `button` once what it opened has closed. Never with a
 * scroll: a link in it may have taken the visitor to another place of the page,
 * which the browser would leave again for the button. A visitor who went on to
 * something else by themselves keeps it.
 */
export function focusBack(event: Event, button: HTMLElement | null | undefined): void {
  event.preventDefault()
  const { activeElement } = document
  const left = activeElement && activeElement !== document.body && !(event.target as Element).contains(activeElement)
  if (!left && button?.isConnected) button.focus({ preventScroll: true })
}

/** Whether a press on a link leads to a place of the page it is on: what holds the link is then in the way. */
export function leadsWithinPage({ target, metaKey, ctrlKey, shiftKey }: MouseEvent): boolean {
  const link = (target as Element).closest<HTMLAnchorElement>('a[href]')
  if (!link || link.target === '_blank' || metaKey || ctrlKey || shiftKey) return false
  const { origin, pathname, search } = new URL(link.href, window.location.href)
  return origin === window.location.origin && pathname === window.location.pathname && search === window.location.search
}
