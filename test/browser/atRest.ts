import type { Frame, Page } from 'playwright-core'

/**
 * Once the page, or one in a frame of it, stands still: what its scripts put off to the next frame has
 * run, every movement with an end has ended and it scrolls no more. For what
 * must not happen after something else did: look when it is over, not
 * after a while. A movement without an end (a spinner) is not waited for.
 */
export const atRest = (page: Page | Frame) => page.evaluate(async () => {
  const moving = () => document.getAnimations().filter(({ playState, effect }) => playState === 'running' && effect!.getComputedTiming().endTime !== Infinity)
  let place: number
  do {
    place = window.scrollY
    await Promise.allSettled(moving().map(({ finished }) => finished))
    await new Promise<void>(resolve => requestAnimationFrame(() => setTimeout(resolve)))
  } while (place !== window.scrollY || moving().length > 0)
})
