/**
 * Loads the page again, once, when one of its scripts cannot be downloaded or
 * a newer build is out: the build the browser holds may be gone.
 *
 * Nuxt's own plugin for it (`emitRouteChunkError: 'automatic-immediate'`)
 * reloads at the route being navigated to, else at `nuxtApp._route`, which is
 * still `/` once the router's first navigation has failed: a visitor of a
 * product page whose start-up script failed was taken to the home page
 * (storefront#621, nuxt 4.7.1). Here the address
 * in the browser counts until a navigation heads somewhere else, so the page
 * they opened is the one that loads again and, when the script fails a second
 * time, the one the start-up guard keeps.
 *
 * Ordered with the guard, before every plugin that downloads a script.
 * `reloadNuxtApp` itself refuses a second reload of one path within ten seconds.
 */
export default defineNuxtPlugin({
  name: 'chunk-reload',
  order: -25,
  setup(nuxtApp) {
    const navigation = navigationTargetOf(nuxtApp)
    nuxtApp.hook('app:chunkError', () => {
      const heading = navigation.fullPath()
      const { pathname, search, hash } = window.location
      // Without a path it reloads the address as it is, query and fragment included.
      reloadNuxtApp(heading === undefined || heading === pathname + search + hash ? {} : { path: heading })
    })
    nuxtApp.hook('app:manifest:update', () => {
      reloadNuxtApp()
    })
  },
})
