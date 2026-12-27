/**
 * How long one address counts as loaded again. A script on a stalled
 * connection can take far longer to fail than `reloadNuxtApp`'s own ten
 * seconds, and the page then loaded again after every failure, without end.
 */
const RELOADED_FOR_MS = 5 * 60 * 1000

/**
 * Loads the page again when one of its scripts cannot be downloaded or a newer
 * build is out: the build the browser holds may be gone. After a failed script,
 * once in `RELOADED_FOR_MS` for one address, which `reloadNuxtApp` remembers
 * for the tab.
 *
 * Nuxt's own plugin for it (`emitRouteChunkError: 'automatic-immediate'`)
 * reloads at the route being navigated to, else at `nuxtApp._route`, which is
 * still `/` once the router's first navigation has failed: a visitor of a
 * product page whose start-up script failed was taken to the home page
 * (storefront#621, nuxt 4.7.1). Here the address in the browser counts until a
 * navigation heads somewhere else, so the page they opened is the one that
 * loads again and, when the script fails a second time, the one the start-up
 * guard keeps.
 *
 * A page somebody has typed in is not loaded again as long as it works: a
 * half-written address is worth more than the part that is missing, a window or
 * a section of the store, and the next page they open brings the new build. It
 * works once it is live, and before that when the script is a section's
 * (`lostBySection`); one it cannot start without still loads it again (#969).
 *
 * A browser that is offline keeps the page it shows: loading it again would
 * put the browser's own error page in its place. A navigation still goes to
 * its page, as a plain link would.
 *
 * Ordered with the guard, before every plugin that downloads a script.
 */
export default defineNuxtPlugin({
  name: 'chunk-reload',
  order: -25,
  setup(nuxtApp) {
    const navigation = navigationTargetOf(nuxtApp)
    const typedHere = watchTyping()
    nuxtApp.hook('app:chunkError', async ({ error }) => {
      const heading = navigation.fullPath()
      const { pathname, search, hash } = window.location
      if (heading !== undefined && heading !== pathname + search + hash) {
        reloadNuxtApp({ path: heading, ttl: RELOADED_FOR_MS })
      }
      else if (navigator.onLine && !(typedHere() && (!nuxtApp.isHydrating || await lostBySection(error)))) {
        // Without a path it reloads the address as it is, query and fragment included.
        reloadNuxtApp({ ttl: RELOADED_FOR_MS })
      }
    })
    nuxtApp.hook('app:manifest:update', () => {
      if (!typedHere()) reloadNuxtApp()
    })
  },
})
