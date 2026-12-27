/**
 * A page a share link shows is a document of its own: what it draws (the draft's
 * menus and texts), and that it counts as nobody's visit (`useBuilderSurface`),
 * are settled as it loads. So a link into one, out of it to the store, or to
 * another page of the link loads that page anew: the store's own menus are there
 * again, and a link that was revoked meanwhile shows nothing. A list's page and
 * its filters are in the query, and stay in the document.
 *
 * In a frame (an AI app shows a draft in one) the way to the store is closed, a
 * search's too: its pages refuse to be framed (`builderFraming`), so the browser
 * would put its own error in the preview's place. `keepShareFrame` does the same
 * for the links, before the app is there as well.
 */
export default defineNuxtRouteMiddleware((to, from) => {
  if (import.meta.server || to.path === from.path) return
  const shared = isBuilderSharePath(to.path)
  if (useBuilderSurface() !== 'share' && !shared) return
  if (window.top !== window.self && !shared) return abortNavigation()
  return navigateTo(to.fullPath, { external: true })
})
