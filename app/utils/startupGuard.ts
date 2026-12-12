/**
 * Whether the browser could start the app, decided at `app:created`.
 *
 * When a chunk the app starts from cannot be downloaded (a dropped
 * connection, or a browser without import maps fetching a chunk that
 * imports `#entry`), a plugin throws while the app starts. Nuxt then runs
 * the first navigation and mounts anyway: the route middleware, every page
 * and `error.vue` need i18n, they throw, and the visitor is left with an
 * empty page in place of the one the server already rendered
 * (storefront#609). That rendered page is complete and its links are plain
 * links, so it is what the visitor keeps: the guard stops `app:created`
 * before the router's hook and the mount run.
 *
 * The app can start when both hold:
 * - the plugin chain was not cut: its last plugin ran
 *   (`plugins/startup-complete.client.ts`). A plugin that throws while
 *   `payload.error` is unset stops the chain there;
 * - i18n is set up. A plugin that throws once `payload.error` is set does not
 *   stop the chain: Nuxt keeps the error and runs the rest, so the last
 *   plugin runs too. On 12 Dec 2026 a failed download of the i18n config set
 *   `payload.error` before the i18n plugin's own rejection arrived, and the
 *   app mounted without i18n (webside on staging, the incident's exact
 *   errors).
 *
 * Any other error leaves Nuxt's own handling in place.
 */
export function createStartupGuard(serverRendered: boolean) {
  let pluginsRan = false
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
    /** `app:created`: throws to keep a server-rendered page the app could not start on. */
    onAppCreated(i18nReady: boolean) {
      if (serverRendered && !(pluginsRan && i18nReady)) throw new StartupFailedError(firstError)
    },
  }
}

export class StartupFailedError extends Error {
  override name = 'StartupFailedError'

  constructor(cause: unknown) {
    super('The app could not start in this browser; the server-rendered page stays as it is', { cause })
  }
}
