/**
 * A private page's preview (`PRIVATE_PAGES`) is a document of its own: what keeps
 * the person out of it is set up as it loads. Its address is an alias of the real
 * page, so inside the store's app it would be that page, with the person on it:
 * a link that leads there loads the document instead.
 */
export default defineNuxtRouteMiddleware((to) => {
  if (import.meta.server || usePrivatePreview() || !privatePreviewOf(to.path)) return
  return navigateTo(to.fullPath, { external: true })
})
