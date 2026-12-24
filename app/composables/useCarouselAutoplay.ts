/**
 * The autoplay a hero carousel hands `UCarousel`, in every design.
 *
 * Autorotation is opt-in, refused under reduced motion, and only ever
 * runs where a pointer can pause it: a phone has no hover, so a slide
 * that moves on its own there changes under the reader's thumb.
 * `stopOnMouseEnter` is the pause and `stopOnInteraction` the stop for
 * a drag. Both media queries are client-only by construction, which also
 * keeps the plugin off the server render.
 */
export function useCarouselAutoplay(delay: () => number | undefined) {
  const reducedMotion = import.meta.client
    ? useMediaQuery('(prefers-reduced-motion: reduce)')
    : ref(false)
  const canHover = import.meta.client
    ? useMediaQuery('(hover: hover) and (pointer: fine)')
    : ref(false)

  return computed(() => {
    const ms = delay()
    return ms && ms > 0 && !reducedMotion.value && canHover.value
      ? { delay: ms, stopOnMouseEnter: true, stopOnInteraction: true }
      : false as const
  })
}
