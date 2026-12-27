/** The place of a page's own content, in every layout: what the skip link leads to. */
export const PAGE_CONTENT = '#main-content'

/** Whether a press on a link leads to a place of the page it is on: what holds the link is then in the way. */
function leadsWithinPage(link: HTMLAnchorElement, { metaKey, ctrlKey, shiftKey }: MouseEvent): boolean {
  if (link.target === '_blank' || metaKey || ctrlKey || shiftKey) return false
  const { origin, pathname, search } = new URL(link.href)
  return origin === window.location.origin && pathname === window.location.pathname && search === window.location.search
}

/** The place of the page a `#` address names, as the browser reads it: an empty one is the page's top. */
export function placeOf(hash: string): HTMLElement {
  const id = hash.slice(1)
  try {
    return document.getElementById(decodeURIComponent(id)) ?? document.body
  }
  catch {
    return document.getElementById(id) ?? document.body
  }
}

/** Where on this page a press leads: a place of it, `null` for the page as it stands, or `undefined` when it leads elsewhere, or is on no link. */
export function pressedPlace(event: MouseEvent): HTMLElement | null | undefined {
  const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]')
  if (!link || !leadsWithinPage(link, event)) return undefined
  // Without a `#` the page moves only if it stood at one: then to its top.
  return link.href.includes('#') || window.location.hash ? placeOf(new URL(link.href).hash) : null
}

/**
 * Puts the keyboard at a place of the page, as the browser does for a link to
 * it: on what takes the focus, else before what comes next in it, which is no
 * control and so gets no ring. The page is there already: no scroll.
 */
export function focusPlace(place: HTMLElement): void {
  place.focus({ preventScroll: true })
  if (document.activeElement === place && place !== document.body) return
  const { outline } = place.style
  place.tabIndex = -1
  place.style.outline = 'none'
  place.addEventListener('blur', () => {
    place.removeAttribute('tabindex')
    place.style.outline = outline
  }, { once: true })
  place.focus({ preventScroll: true })
}
