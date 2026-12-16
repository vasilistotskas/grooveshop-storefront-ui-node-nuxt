/**
 * Whether the browser could start the app, decided at `app:beforeMount`.
 *
 * When a chunk the app starts from cannot be downloaded (a dropped
 * connection, or a browser without import maps fetching a chunk that
 * imports `#entry`), Nuxt goes on to its first navigation and mounts
 * anyway, over the page the server already rendered: an error page, or an
 * empty one where the route middleware and `error.vue` read an i18n that
 * never set up (storefront#609). That rendered page is complete and its
 * links are plain links, so it is what the visitor keeps: the guard stops
 * `app:beforeMount`, before Vue mounts anything over it.
 *
 * On a page the server rendered without an error, the start counts as failed
 * when either holds:
 * - the plugin chain was cut: its last plugin did not run
 *   (`plugins/startup-complete.client.ts`). A plugin that throws while
 *   `payload.error` is unset stops the chain there;
 * - the client set `payload.error` while it started. The router plugin
 *   navigates twice: in its setup (`router.isReady()`) and again in its
 *   `app:created` hook (a forced `router.replace`). Each loads the page,
 *   layout and middleware chunks and sets the error through `showError`
 *   when one fails. A plugin that throws after the first does not stop the
 *   chain: Nuxt keeps the first error and runs the rest. On 12 Dec 2026 this is how webside went empty on staging with the
 *   first guard deployed: the chain ran to its end and i18n never set up.
 *
 * A page the server rendered as an error, and a page it did not render, are
 * left to Nuxt.
 */
export function createStartupGuard(renderedWithoutError: boolean) {
  let pluginsRan = false
  let mounting = false
  let firstError: unknown
  return {
    /** The last plugin of the chain ran. */
    markPluginsRan() {
      pluginsRan = true
    },
    /** `app:error`: keeps the first error as the cause of a failed start. */
    onAppError(error: unknown) {
      firstError ??= error
    },
    /**
     * What broke the start, for the reports of the errors that follow from
     * it: the first error while the app starts, and after a failed start,
     * whose page never mounts. Nothing once the app mounts.
     */
    startupError(): unknown {
      return mounting ? undefined : firstError
    },
    /** `app:beforeMount`, told whether the client set `payload.error`: throws to keep the rendered page. */
    onBeforeMount(clientError: boolean) {
      if (renderedWithoutError && (!pluginsRan || clientError)) throw new StartupFailedError(firstError)
      mounting = true
    },
  }
}

export class StartupFailedError extends Error {
  override name = 'StartupFailedError'

  constructor(cause: unknown) {
    super('The app could not start in this browser; the server-rendered page stays as it is', { cause })
  }
}
