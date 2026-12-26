import type { CarouselProps } from '@nuxt/ui'

type Embla = Parameters<Extract<CarouselProps['watchDrag'], (...given: never[]) => unknown>>[0]
/** What a carousel gives to move it. */
export interface CarouselMoves { emblaApi?: Embla }

/**
 * Whether a swipe that starts at `event` moves the carousel: not where it
 * starts in something that scrolls the same way itself (a wide table, a row of
 * tabs) or in a carousel inside this one, which then has it.
 */
export function swipesCarousel(embla: Embla, event: Event): boolean {
  const viewport = embla.rootNode()
  const across = embla.internalEngine().options.axis === 'x'
  for (let node = event.target as Element | null; node && node !== viewport; node = node.parentElement) {
    if (node.matches('[data-slot="viewport"]')) return false
    const { overflowX, overflowY } = getComputedStyle(node)
    const [room, held, overflow] = across ? [node.clientWidth, node.scrollWidth, overflowX] : [node.clientHeight, node.scrollHeight, overflowY]
    if (held > room && ['auto', 'scroll'].includes(overflow)) return false
  }
  return true
}
