/**
 * An `IntersectionObserver` a spec scrolls by hand. Like the browser's, a new
 * observer is told where its target is (after `observe`, asynchronously),
 * and an observer is told of a move only when it crosses one of its thresholds.
 *
 * `vi.stubGlobal('IntersectionObserver', viewport.Observer)` in a
 * `beforeEach`, and `viewport.reset()` beside it.
 */

/** A target `element` px tall with `visible` px of it on a `screen` px tall viewport, all one px wide. */
interface Placement {
  element: number
  visible: number
  screen: number
}

function rect(height: number) {
  return { x: 0, y: 0, top: 0, left: 0, right: 1, bottom: height, width: 1, height } as DOMRectReadOnly
}

export function createViewportMock() {
  const onScreen = new Map<Element, Placement>()
  const observers = new Set<Observer>()

  class Observer {
    readonly targets = new Set<Element>()
    /** Per target, how many thresholds its last report had reached (the browser's threshold index). */
    private readonly reached = new Map<Element, number>()

    constructor(private readonly callback: IntersectionObserverCallback, readonly options?: IntersectionObserverInit) {}

    observe(target: Element) {
      this.targets.add(target)
      observers.add(this)
      queueMicrotask(() => this.report(target, true))
    }

    unobserve(target: Element) {
      this.targets.delete(target)
    }

    disconnect() {
      this.targets.clear()
      observers.delete(this)
    }

    report(target: Element, first = false) {
      if (!this.targets.has(target)) return
      const placement = onScreen.get(target)
      const ratio = placement ? placement.visible / placement.element : 0
      const reached = placement ? [this.options?.threshold ?? 0].flat().filter(threshold => ratio >= threshold).length : 0
      if (!first && this.reached.get(target) === reached) return
      this.reached.set(target, reached)
      this.callback(
        [{
          target,
          time: performance.now(),
          isIntersecting: !!placement,
          intersectionRatio: ratio,
          boundingClientRect: rect(placement?.element ?? 1),
          intersectionRect: rect(placement?.visible ?? 0),
          rootBounds: rect(placement?.screen ?? 1),
        } as IntersectionObserverEntry],
        this as unknown as IntersectionObserver,
      )
    }
  }

  const place = (target: Element, placement: Placement) => {
    if (placement.visible > 0) onScreen.set(target, placement)
    else onScreen.delete(target)
    for (const observer of observers) observer.report(target)
  }
  /** `ratio` of a target as tall as the screen is on it. */
  const move = (target: Element, ratio: number) => place(target, { element: 1, visible: ratio, screen: 1 })

  return {
    Observer,
    /** Every element something is watching. */
    observed: () => [...observers].flatMap(observer => [...observer.targets]),
    /** The elements watched by an observer that reports `threshold` among its ratios. */
    observedAt: (threshold: number) => [...observers]
      .filter(observer => [observer.options?.threshold].flat().includes(threshold))
      .flatMap(observer => [...observer.targets]),
    move,
    place,
    enter: (target: Element) => move(target, 1),
    leave: (target: Element) => move(target, 0),
    reset: () => {
      onScreen.clear()
      observers.clear()
    },
  }
}
