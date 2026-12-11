/**
 * Keeps the server-rendered page when the app cannot start in the browser
 * (`createStartupGuard`, storefront#609).
 *
 * Ordered before `nuxt:router` (`enforce: 'pre'`, order -20), whose own
 * `app:created` hook runs the first navigation: hooks run in the order they
 * were added and a throwing one stops the rest, so the navigation and the
 * mount never run over the rendered page.
 */
export default defineNuxtPlugin({
  name: 'startup-guard',
  order: -25,
  setup(nuxtApp) {
    const guard = createStartupGuard(Boolean(nuxtApp.payload.serverRendered))
    nuxtApp.hook('app:error', guard.onAppError)
    nuxtApp.hook('app:created', guard.onAppCreated)
  },
})
