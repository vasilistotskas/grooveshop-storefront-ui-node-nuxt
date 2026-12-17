/**
 * An `IntersectionObserver` a spec scrolls by hand. Like the browser's, a new
 * observer is told where its target is (after `observe`, asynchronously),
 * and every observer of a target is told when that changes.
 *
 * `vi.stubGlobal('IntersectionObserver', viewport.Observer)` in a
 * `beforeEach`, and `viewport.reset()` beside it.
 */
export function createViewportMock() {
  const onScreen = new Map<Element, number>()
  const observers = new Set<Observer>()

  class Observer {
    readonly targets = new Set<Element>()

    constructor(private readonly callback: IntersectionObserverCallback, readonly options?: IntersectionObserverInit) {}

    observe(target: Element) {
      this.targets.add(target)
      observers.add(this)
      queueMicrotask(() => this.report(target))
    }

    unobserve(target: Element) {
      this.targets.delete(target)
    }

    disconnect() {
      this.targets.clear()
      observers.delete(this)
    }

    report(target: Element) {
      if (!this.targets.has(target)) return
      this.callback(
        [{ target, isIntersecting: onScreen.has(target), intersectionRatio: onScreen.get(target) ?? 0 } as IntersectionObserverEntry],
        this as unknown as IntersectionObserver,
      )
    }
  }

  const move = (target: Element, ratio: number) => {
    if (ratio > 0) onScreen.set(target, ratio)
    else onScreen.delete(target)
    for (const observer of observers) observer.report(target)
  }

  return {
    Observer,
    /** Every element something is watching. */
    observed: () => [...observers].flatMap(observer => [...observer.targets]),
    observedAt: (threshold: number) => [...observers].filter(observer => observer.options?.threshold === threshold).flatMap(observer => [...observer.targets]),
    move,
    enter: (target: Element) => move(target, 1),
    leave: (target: Element) => move(target, 0),
    reset: () => {
      onScreen.clear()
      observers.clear()
    },
  }
}
