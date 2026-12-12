/**
 * Keeps the server-rendered page when the app cannot start in the browser
 * (`createStartupGuard`, storefront#609).
 *
 * Ordered before `nuxt:router` (`enforce: 'pre'`, order -20), whose own
 * `app:created` hook runs the first navigation: hooks run in the order they
 * were added and a throwing one stops the rest, so the navigation and the
 * mount never run over the rendered page. `startup-complete.client.ts`, the
 * last plugin, tells the guard the chain was not cut. Whether the server
 * rendered an error is read here, before any plugin that can set one on the
 * client: the router's first navigation runs in `nuxt:router`, after this.
 *
 * In development a plugin that throws therefore leaves the rendered page
 * standing, not Nuxt's error page: the error is in the console
 * (`NUXT_E1005`) and in the client error reports.
 */
export default defineNuxtPlugin({
  name: 'startup-guard',
  order: -25,
  setup(nuxtApp) {
    const guard = createStartupGuard(Boolean(nuxtApp.payload.serverRendered && !nuxtApp.payload.error))
    nuxtApp.hook('app:error', guard.onAppError)
    nuxtApp.hook('app:created', () => guard.onAppCreated(Boolean(nuxtApp.payload.error)))
    return { provide: { startupGuard: guard } }
  },
})
