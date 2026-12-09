/**
 * Record the page a navigation is heading for before the app's other route
 * middleware runs (Nuxt sorts global middleware by file name; only its own
 * synchronous `validate` runs earlier), so a browser
 * error raised by a middleware or by the new page's setup names that page
 * (`app/plugins/error-reporting.client.ts`).
 */
export default defineNuxtRouteMiddleware((to) => {
  if (import.meta.server) return
  navigationTargetOf(useNuxtApp()).start(to)
})
