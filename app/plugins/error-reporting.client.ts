/**
 * Browser errors into the logs (`log.source:client` in VictoriaLogs).
 *
 * evlog's client transport ships only explicit `log.*` calls, so uncaught
 * Vue errors, startup errors, window errors and unhandled promise
 * rejections never left the browser: two client events reached production
 * in seven days. Each distinct error goes through `log.error` once per
 * page load (`createClientErrorReporter`); the ingest route is
 * rate-limited on the server. A browser that cannot run the page
 * (`browserCannotRunPage`: no import maps) reports at `warn`. Each report
 * names its page by route pattern (`ClientErrorPage`): the page shown, as
 * Nuxt's `useRoute()` holds it until the new page renders, and the page the
 * latest navigation is heading for, recorded before any other route
 * middleware runs (`0.navigation-target.global.ts`) or, once the router has
 * moved on, the router's own route while the new page sets up.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const router = useRouter()
  const shown = useRoute()
  const navigation = navigationTargetOf(nuxtApp)
  // The first navigation landed before this plugin ran.
  navigation.settle(router.currentRoute.value)
  router.afterEach((to) => {
    navigation.settle(to)
  })

  const report = createClientErrorReporter(
    (level, entry) => log[level](entry),
    {
      unsupportedBrowser: browserCannotRunPage(document, window.HTMLScriptElement),
      page: () => {
        const route = routePatternOf(shown)
        const routed = router.currentRoute.value
        const navigatingTo = navigation.pattern()
          ?? (routed.fullPath === shown.fullPath ? undefined : routePatternOf(routed))
        return { ...(route ? { route } : {}), ...(navigatingTo ? { navigatingTo } : {}) }
      },
    },
  )

  nuxtApp.hook('vue:error', (error, _instance, info) => {
    report('vue-error', error, info)
  })
  // Nuxt's own chunk detection (`experimental.emitRouteChunkError`), fired
  // before it reloads the page: a chunk the visitor's browser could not
  // download. Logged at `warn`, once, however many hooks the error reaches.
  nuxtApp.hook('app:chunkError', ({ error }) => {
    report('chunk-error', error)
  })
  nuxtApp.hook('app:error', (error) => {
    report('app-error', error)
  })

  useEventListener(window, 'error', (event: ErrorEvent) => {
    // A cross-origin script (a pixel, an extension) reports only
    // "Script error." with no error object: nothing to act on.
    if (!event.error && event.message === 'Script error.') return
    report('window-error', event.error ?? event.message)
  })
  useEventListener(window, 'unhandledrejection', (event: PromiseRejectionEvent) => {
    report('unhandled-rejection', event.reason)
  })
})
