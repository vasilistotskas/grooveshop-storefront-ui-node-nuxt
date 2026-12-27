import { parsePath } from 'ufo'
import type { RouteLocationNormalized } from 'vue-router'

/**
 * For what waits before it takes the shopper to another page (a page's guard, on
 * the way to `at`; a component of the page `at`): whether they are still going to
 * `at`, or on it, once the wait is over. Vue Router follows a redirect of a
 * navigation that a later one has replaced, so a press the shopper gave up on
 * would pull them off the page they chose next. A guard answers that with
 * nothing, never `false`: the router then cancels it, and `false` would rewind a
 * step back.
 */
export function useStillHeadedTo(): (at: RouteLocationNormalized) => boolean {
  const navigation = navigationTargetOf(useNuxtApp())
  const { currentRoute } = useRouter()
  // One request is one navigation: the server has none to give up on.
  return at => import.meta.server || navigation.leadsTo(at, currentRoute.value)
}

/**
 * The same for a component that may move the shopper at any time while its page
 * is open: whether they are on that page and not on their way to another. By the
 * path, since a page changes its own query and hash and stays the same page.
 */
export function useStillOnPage(): () => boolean {
  const navigation = navigationTargetOf(useNuxtApp())
  const { currentRoute } = useRouter()
  const { path } = currentRoute.value
  return () => currentRoute.value.path === path && parsePath(navigation.fullPath() ?? path).pathname === path
}
