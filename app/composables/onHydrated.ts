/**
 * Runs `run` once the component's own markup is live: right after the server's
 * is hydrated, or after it is first drawn in the browser. `onMounted` can come
 * much later: inside a Suspense, as every page is, it waits for all of its async
 * parts, while what is already hydrated takes clicks and text. Never runs on
 * the server.
 */
export function onHydrated(run: () => void): void {
  // Hydration runs through in one go, so the next tick is the first after it.
  onBeforeMount(() => void nextTick(run))
}
