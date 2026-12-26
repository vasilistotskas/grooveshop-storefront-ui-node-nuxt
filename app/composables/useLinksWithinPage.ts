import type { InjectionKey } from 'vue'

const AROUND: InjectionKey<(place: HTMLElement | null) => void> = Symbol('opened-around')

/**
 * The links in something that opens at a press (a window, a box beside its
 * button) that lead to a place of the page it is on: it closes, and so does all
 * it stands in, even when the address does not change; and the keyboard goes to
 * that place. Closed in any other way, the focus goes back to the button.
 */
export function useLinksWithinPage(close: () => void) {
  const closeAround = inject(AROUND, undefined)
  let place: HTMLElement | null = null
  const leave = (to: HTMLElement | null) => {
    place = to
    close()
    closeAround?.(to)
  }
  provide(AROUND, leave)

  return {
    follow(event: MouseEvent): void {
      const to = pressedPlace(event)
      if (to !== undefined) leave(to)
    },
    /** Once it has closed. Never with a scroll, which would leave the place again; a visitor who went on to something else by themselves keeps it. */
    giveBack(event: Event, button: HTMLElement | null | undefined): void {
      event.preventDefault()
      const to = place
      place = null
      if (to?.isConnected) return focusPlace(to)
      const { activeElement } = document
      const left = activeElement && activeElement !== document.body && !(event.target as Element).contains(activeElement)
      if (!left && button?.isConnected) button.focus({ preventScroll: true })
    },
  }
}
