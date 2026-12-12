/**
 * Keeps the server-rendered page when the app cannot start in the browser
 * (`createStartupGuard`, storefront#609).
 *
 * Ordered before `nuxt:router` (`enforce: 'pre'`, order -20): whether the
 * server rendered an error is read here, before any plugin that can set one
 * on the client (the router's first navigation runs in `nuxt:router`'s
 * setup). The decision waits for `app:beforeMount`, after both of the
 * router's navigations (its setup and its `app:created` hook), and a throw
 * there stops the mount: the entry runs `app:created`, `app:beforeMount` and
 * the mount in one `try`. `startup-complete.client.ts`, the last plugin,
 * tells the guard the chain was not cut.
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
    nuxtApp.hook('app:beforeMount', () => guard.onBeforeMount(Boolean(nuxtApp.payload.error)))
    return { provide: { startupGuard: guard } }
  },
})
