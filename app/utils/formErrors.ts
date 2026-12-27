import type { FormErrorEvent } from '@nuxt/ui'

/** The control one answers with: `field` itself, or the first that is on in the box of a field or in a group of answers (radios, ticks, stars). */
function controlOf(field: HTMLElement): HTMLElement {
  const CONTROLS = 'input, textarea, select, button, [role="spinbutton"]'
  const answers = (control: HTMLElement) => !control.matches('[disabled], [type="hidden"], [aria-hidden="true"]')
  return field.matches(CONTROLS) ? field : [...field.querySelectorAll<HTMLElement>(CONTROLS)].find(answers) ?? field
}

/**
 * Take the shopper to the first field that failed validation.
 *
 * A long form — checkout, signup, an address — can fail on a field that
 * is nowhere near the button that was just pressed. Nuxt UI renders the
 * message beside the field and leaves the page where it is, so the
 * submit looks like it did nothing: the shopper presses again, gets the
 * same silence, and leaves. Scroll the field into view and focus it, so
 * the message is on screen and typing continues where the problem is.
 *
 * Focus moves first with `preventScroll` so the browser's own jump does
 * not fight the smooth scroll that follows, and the field is centred
 * rather than pinned under a sticky header.
 *
 * Only an error on a field that is on screen can be scrolled to: Nuxt UI
 * gives an error no id when its input is not rendered, and such an error
 * shows nowhere. Among those on screen, the one that comes first on the
 * page wins — not the first key in the schema, because designs lay out
 * the same fields in different orders (default checkout draws email
 * before first name; webside draws first name first). A form that hides
 * fields must open them before calling this (checkout's saved address
 * does, `Checkout/StepPersonalInfo.vue`).
 *
 * Honours `prefers-reduced-motion`: an animated jump is exactly what
 * that setting exists to prevent.
 */
export function scrollToFirstFormError(event: Pick<FormErrorEvent, 'errors'>): void {
  if (!import.meta.client) return

  let first: { id: string, element: HTMLElement } | undefined
  for (const error of event?.errors ?? []) {
    if (!error.id) continue
    const element = document.getElementById(error.id)
    if (!element) continue
    if (!first || (first.element.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_PRECEDING)) {
      first = { id: error.id, element }
    }
  }
  if (!first) return

  const { id, element } = first

  const prefersReducedMotion
    = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

  element.scrollIntoView({
    behavior: prefersReducedMotion ? 'auto' : 'smooth',
    block: 'center',
  })

  // Focus, with scrolling prevented so it cannot fight the scroll
  // above — then assert it again once the current task drains.
  //
  // A failed submit re-renders the form, and a focus set while that
  // patch is in flight is lost along with the node it was set on:
  // measured on production, the field scrolled into view and focus fell
  // back to <body>. The re-assert is a `setTimeout`, NOT a
  // `requestAnimationFrame`, because animation frames never fire in a
  // hidden tab while timers still do — and the re-assert is the half
  // that actually lands.
  const focusField = () => {
    const field = document.getElementById(id)
    if (field) controlOf(field).focus({ preventScroll: true })
  }
  focusField()
  setTimeout(focusField, 0)
}
