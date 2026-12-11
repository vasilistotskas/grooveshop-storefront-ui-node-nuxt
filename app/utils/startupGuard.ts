/**
 * Whether the browser could start the app, decided at `app:created`.
 *
 * A plugin that throws while the app starts (most often a chunk the browser
 * could not download: a dropped connection, or a browser without import maps
 * fetching a chunk that imports `#entry`) stops the plugins after it, the
 * i18n plugin among them. Nuxt then runs the first navigation and mounts its
 * error page anyway: the route middleware and `error.vue` need i18n, both
 * throw, and the visitor is left with an empty page in place of the one the
 * server already rendered (storefront#609). That rendered page is complete
 * and its links are plain links, so it is what the visitor keeps: the guard
 * stops `app:created` before the router's hook and the mount run.
 */
export function createStartupGuard(serverRendered: boolean) {
  let created = false
  let failed = false
  return {
    /** `app:error`: an error before `app:created` is the app failing to start. */
    onAppError() {
      if (!created) failed = true
    },
    /** `app:created`: throws to keep a server-rendered page the app could not start on. */
    onAppCreated() {
      created = true
      if (failed && serverRendered) throw new StartupFailedError()
    },
  }
}

export class StartupFailedError extends Error {
  override name = 'StartupFailedError'

  constructor() {
    super('The app could not start in this browser; the server-rendered page stays as it is')
  }
}
