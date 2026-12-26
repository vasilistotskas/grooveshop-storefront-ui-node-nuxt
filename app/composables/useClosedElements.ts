import type { InjectionKey } from 'vue'

const CLOSED: InjectionKey<Set<string>> = Symbol('closed-elements')

/**
 * Keeps which elements of a section its visitor closed (an alert with a button
 * for it), by node id, for as long as the section is on the page
 * (`PageSection/Renderer`). Kept here and not in the element, so whatever holds
 * it knows it draws nothing any more (`useElementDraws`): a band of nothing
 * else goes with it.
 */
export function provideClosedElements(): void {
  provide(CLOSED, shallowReactive(new Set<string>()))
}

export function useClosedElements() {
  const closed = inject(CLOSED, undefined)
  return {
    isClosed: ({ nodeId }: UiPart): boolean => nodeId !== undefined && !!closed?.has(nodeId),
    close({ nodeId }: UiPart): void {
      if (!closed || nodeId === undefined) throw new Error('An element was closed outside a section (`provideClosedElements`)')
      closed.add(nodeId)
    },
  }
}
