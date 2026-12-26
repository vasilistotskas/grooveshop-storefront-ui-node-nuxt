import type { FormErrorEvent } from '@nuxt/ui'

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
 * shows nowhere. The first error that has an element wins; a form that
 * hides fields must open them before calling this (checkout's saved
 * address does, `Checkout/StepPersonalInfo.vue`).
 *
 * Honours `prefers-reduced-motion`: an animated jump is exactly what
 * that setting exists to prevent.
 */
export function scrollToFirstFormError(event: Pick<FormErrorEvent, 'errors'>): void {
  if (!import.meta.client) return

  const firstError = event?.errors?.find(error => error.id && document.getElementById(error.id))
  if (!firstError?.id) return

  const element = document.getElementById(firstError.id)
  if (!element) return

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
    const field = document.getElementById(firstError.id!)
    if (!field) return
    field.focus({ preventScroll: true })
    // A group of answers (radios, ticks, stars) takes no focus itself: the first of them does.
    if (document.activeElement !== field) field.querySelector<HTMLElement>('button:enabled, input:enabled, [tabindex="0"]')?.focus({ preventScroll: true })
  }
  focusField()
  setTimeout(focusField, 0)
}
