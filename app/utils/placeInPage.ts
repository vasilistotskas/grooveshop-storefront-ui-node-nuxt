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
