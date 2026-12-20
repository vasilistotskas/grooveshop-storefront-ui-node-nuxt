/**
 * The longest `afterLoadWhenIdle` waits for an idle moment once the page
 * has loaded: a page that never goes idle still gets the work done.
 */
export const LOAD_IDLE_TIMEOUT_MS = 5000

/**
 * Resolves once the browser has painted the next frame: a task queued from
 * a `requestAnimationFrame` callback runs after that frame, the pattern
 * web.dev gives for deferring the non-urgent part of an event handler
 * (https://web.dev/articles/optimize-inp). For work a tap sets off that the
 * visitor does not see, so the tap's own response is painted first and the
 * work does not count against its INP. Browser only.
 *
 * A hidden page paints nothing, and browsers pause `requestAnimationFrame`
 * in background tabs (MDN, `Window.requestAnimationFrame`), so there the
 * work runs in the next task instead of waiting until the tab is shown. A
 * consent change made in another tab reaches a hidden one this way: its
 * gtag update and the withdrawal's reload run at once. If the page is
 * visible at the call and hides before the frame paints, a
 * `visibilitychange` listener cancels the frame and settles in the next
 * task too.
 */
export function afterNextPaint(): Promise<void> {
  return new Promise((resolve) => {
    if (document.visibilityState === 'hidden') {
      setTimeout(resolve, 0)
      return
    }
    let settled = false
    const settle = () => {
      if (settled) return
      settled = true
      document.removeEventListener('visibilitychange', onVisibilityChange)
      setTimeout(resolve, 0)
    }
    const onVisibilityChange = () => {
      if (document.visibilityState !== 'hidden') return
      cancelAnimationFrame(frameId)
      settle()
    }
    const frameId = requestAnimationFrame(settle)
    document.addEventListener('visibilitychange', onVisibilityChange)
  })
}

/**
 * Resolves once the page has fully loaded (`load`: every image, the LCP
 * one included) and the main thread is next idle, or `LOAD_IDLE_TIMEOUT_MS`
 * after the load at the latest. For work that is not the visitor's — a
 * third-party tag — so its long task lands while they read, not on their
 * taps. Browser only.
 */
export function afterLoadWhenIdle(): Promise<void> {
  return new Promise((resolve) => {
    const whenIdle = () => {
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(() => resolve(), { timeout: LOAD_IDLE_TIMEOUT_MS })
      }
      else {
        // A browser without requestIdleCallback: the load is the best signal there is.
        setTimeout(resolve, 0)
      }
    }
    if (document.readyState === 'complete') whenIdle()
    else window.addEventListener('load', whenIdle, { once: true })
  })
}
