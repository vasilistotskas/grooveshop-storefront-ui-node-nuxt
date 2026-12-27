import type { AsyncComponentLoader, AsyncComponentOptions, Component } from 'vue'
import { defineAsyncComponent } from 'vue'

/** How to fetch the file of each component made here, by the component. */
const loaders = new WeakMap<Component, AsyncComponentLoader>()

/** The step of Vue's async component that makes the server's markup alive (`defineAsyncComponent`, 3.5; no public option reaches it). */
interface HydratesLate {
  __asyncHydrate: (el: Element, instance: object, hydrate: () => void) => void
}

/**
 * `defineAsyncComponent`, whose file `preloadComponent` can ask for before the
 * component is drawn, and which leaves alone what the server drew when the file is
 * lost as the page comes alive. Vue gives such a component up, asks for its file
 * once more and hydrates one that comes then as nothing: a whole form went off the
 * page, with what was typed in it. Drawn anew, it asks for its file again.
 */
export function lazyComponent(loader: AsyncComponentLoader, options: Omit<AsyncComponentOptions, 'loader'> = {}): Component {
  let lost = false
  const component = defineAsyncComponent({
    ...options,
    loader: () => {
      const asked = loader()
      asked.then(() => {
        lost = false
      }, () => {
        lost = true
      })
      return asked
    },
  })
  const wrapper = component as Component & HydratesLate
  const { __asyncHydrate: hydrateLate } = wrapper
  wrapper.__asyncHydrate = (...drawn) => {
    if (!lost) hydrateLate(...drawn)
  }
  loaders.set(component, loader)
  return component
}

/**
 * Start fetching a component's file now, for a component that is drawn only
 * after something else was waited for: the two then do not wait for each
 * other. One that cannot be fetched is asked for again when it is drawn, and
 * fails there.
 */
export function preloadComponent(component: Component): void {
  loaders.get(component)?.().catch(() => undefined)
}
