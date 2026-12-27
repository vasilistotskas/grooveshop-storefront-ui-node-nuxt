import { isNavigationFailure, NavigationFailureType } from 'vue-router'

/**
 * Browser errors into the logs (`log.source:client` in VictoriaLogs).
 *
 * evlog's client transport ships only explicit `log.*` calls, so uncaught
 * Vue errors, startup errors, window errors and unhandled promise
 * rejections never left the browser: two client events reached production
 * in seven days. Each distinct error goes through `log.error` once per
 * page load (`createClientErrorReporter`); the ingest route is
 * rate-limited on the server. A browser that cannot run the page
 * (`browserCannotRunPage`: no import maps) reports at `warn`, and so do the
 * errors that follow a start broken by the visitor's connection. Each report
 * names its page by route pattern (`ClientErrorPage`): the page shown, as
 * Nuxt's `useRoute()` holds it until the new page renders, and the page the
 * latest navigation is heading for, recorded before the app's other route
 * middleware runs (`0.navigation-target.global.ts`) or, once the router has
 * moved on, the router's own route while the new page sets up.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const router = useRouter()
  const shown = useRoute()
  const navigation = navigationTargetOf(nuxtApp)
  // A navigation an earlier plugin started has landed by now.
  navigation.settle(router.currentRoute.value)
  router.afterEach((to, _from, failure) => {
    // A press on a link to the page they are on ends here, with no guard run.
    if (isNavigationFailure(failure, NavigationFailureType.duplicated)) navigation.stay()
    else navigation.settle(to)
  })
  router.onError((_error, to) => {
    navigation.fail(to)
  })

  const report = createClientErrorReporter(
    (level, entry) => log[level](entry),
    {
      unsupportedBrowser: browserCannotRunPage(document, window.HTMLScriptElement),
      page: () => clientErrorPage(shown, router.currentRoute.value, navigation.pattern()),
      startupError: () => nuxtApp.$startupGuard.startupError(),
    },
  )

  nuxtApp.hook('vue:error', (error, _instance, info) => {
    report('vue-error', error, info)
  })
  // Nuxt's own chunk detection (`experimental.emitRouteChunkError`), fired
  // before the page reloads (`chunk-reload.client.ts`): a chunk the visitor's browser could not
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
