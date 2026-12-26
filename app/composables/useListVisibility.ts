/** What "seen" means to whoever counts it, GA4 and Django alike: half of the creative or list is on screen. */
export const SEEN_SHARE = 0.5

/**
 * The share of a list that must be on screen: half of it, or as much of it as fills half the
 * screen when it is taller than the screen (a 12-card listing on a phone never shows half of itself).
 */
function listSeenShare(list: number, screen: number) {
  return list > screen ? SEEN_SHARE * screen / list : SEEN_SHARE
}

/**
 * Runs `view` when the list `target` answers is seen; it answers none while there is nothing to count.
 * The observer is told only when a threshold is crossed, so its threshold is the list's own share:
 * learnt from each report, and measured again whenever the list or the window changes size, since a
 * list that grows while half-seen would never cross a stale one.
 */
export function useListVisibility(target: () => HTMLElement | undefined, view: () => void) {
  if (import.meta.server) return
  const element = computed(target)
  const share = ref(SEEN_SHARE)
  const measure = () => {
    if (element.value) share.value = listSeenShare(element.value.getBoundingClientRect().height, window.innerHeight)
  }
  useResizeObserver(element, measure)
  useEventListener('resize', measure)
  watch([element, share], ([list, at], _, onCleanup) => {
    if (!list) return
    const observer = new IntersectionObserver((entries) => {
      const entry = entries.at(-1)
      if (!entry || element.value !== list) return
      const needed = listSeenShare(entry.boundingClientRect.height, entry.rootBounds?.height ?? window.innerHeight)
      if (entry.isIntersecting && entry.intersectionRatio >= needed) view()
      else share.value = needed
    }, { threshold: [0, at] })
    observer.observe(list)
    onCleanup(() => observer.disconnect())
  }, { immediate: true, flush: 'post' })
}
