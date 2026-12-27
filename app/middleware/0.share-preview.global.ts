/**
 * A page a share link shows is a document of its own: what it draws (the draft's
 * menus and texts), and that it counts as nobody's visit (`useBuilderSurface`),
 * are settled as it loads. So whatever leads out of it, to the store or to another
 * page of the link, loads that page anew: the store's own menus are there again,
 * and a link that was revoked meanwhile shows nothing. A list's page and its
 * filters are in the query, and stay in the document.
 */
export default defineNuxtRouteMiddleware((to, from) => {
  if (import.meta.server || useBuilderSurface() !== 'share' || to.path === from.path) return
  return navigateTo(to.fullPath, { external: true })
})
