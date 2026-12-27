/**
 * Keeps the page in front of the visitor when a script one part of it needs
 * cannot be downloaded (storefront#688). The server already rendered that
 * part, and Vue leaves an async component's server markup in place when its
 * loader fails while the page hydrates. Until the first
 * `app:suspense:resolve`, though, Nuxt's `handleVueError` (`entry.js`)
 * turns the loader's error into `payload.error`, and the error page
 * replaced the whole readable page. This boundary stops that one kind of
 * error before it gets there; every other error goes on to Nuxt as before,
 * so a fault in our own code still shows the error page.
 *
 * Mounted in `app.vue`, the one ancestor of every layout, page body, chrome
 * part and page-builder section (each a `defineAsyncComponent`:
 * `variantRegistry.ts`, `componentRegistry.ts`), and around each section
 * (`PageSection/Body.vue`), whose own error boundary would otherwise take
 * this error for the section's and remove it. Any other error boundary needs one
 * inside it too (`ChunkFailureBoundary.vue`). Browser only: on the
 * server a chunk that cannot be imported is a broken image and must fail.
 *
 * Nothing is lost by stopping it here: Vite reports the failed import as
 * `vite:preloadError`, which Nuxt turns into `app:chunkError`, which
 * reloads the page once, or tells the visitor that a part is missing
 * (`plugins/chunk-reload.client.ts`, which hears here where that part is),
 * and which `plugins/error-reporting.client.ts` logs.
 */
export function useChunkFailureBoundary() {
  if (import.meta.server) return
  const nuxtApp = useNuxtApp()
  onErrorCaptured((error, instance) => {
    if (!isChunkLoadError(serializeClientError(error))) return
    const part: unknown = instance?.$el
    if (part instanceof Node) void nuxtApp.callHook('page:part-lost', part)
    return false
  })
}
