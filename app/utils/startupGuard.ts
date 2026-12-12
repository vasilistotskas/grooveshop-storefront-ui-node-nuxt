/**
 * Whether the browser could start the app, decided at `app:created`.
 *
 * A plugin that throws while the app starts (most often a chunk the browser
 * could not download: a dropped connection, or a browser without import maps
 * fetching a chunk that imports `#entry`) cuts the plugin chain: Nuxt runs no
 * plugin after it, the i18n plugin among them. Nuxt then runs the first
 * navigation and mounts its error page anyway: the route middleware and
 * `error.vue` need i18n, both throw, and the visitor is left with an empty
 * page in place of the one the server already rendered (storefront#609).
 * That rendered page is complete and its links are plain links, so it is what
 * the visitor keeps: the guard stops `app:created` before the router's hook
 * and the mount run.
 *
 * The chain counts as cut when its last plugin did not run
 * (`plugins/startup-complete.client.ts`). An error that does not cut it (a
 * parallel plugin's, or any error on a page whose error the server already
 * rendered, where Nuxt carries on) leaves Nuxt's own handling in place, since
 * every plugin, i18n included, has run.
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
    onAppCreated() {
      if (serverRendered && !pluginsRan) throw new StartupFailedError(firstError)
    },
  }
}

export class StartupFailedError extends Error {
  override name = 'StartupFailedError'

  constructor(cause: unknown) {
    super('The app could not start in this browser; the server-rendered page stays as it is', { cause })
  }
}
