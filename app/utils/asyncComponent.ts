import type { AsyncComponentLoader, AsyncComponentOptions, Component } from 'vue'
import { defineAsyncComponent } from 'vue'

/** How to fetch the file of each component made here, by the component. */
const loaders = new WeakMap<Component, AsyncComponentLoader>()

/** `defineAsyncComponent`, whose file `preloadComponent` can ask for before the component is drawn. */
export function lazyComponent(loader: AsyncComponentLoader, options: Omit<AsyncComponentOptions, 'loader'> = {}): Component {
  const component = defineAsyncComponent({ ...options, loader })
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
