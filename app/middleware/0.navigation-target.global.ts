/**
 * Record the page a navigation is heading for before any other route
 * middleware runs (global middleware run in file-name order), so a browser
 * error raised by a middleware or by the new page's setup names that page
 * (`app/plugins/error-reporting.client.ts`).
 */
export default defineNuxtRouteMiddleware((to) => {
  if (import.meta.server) return
  navigationTargetOf(useNuxtApp()).start(to)
})
