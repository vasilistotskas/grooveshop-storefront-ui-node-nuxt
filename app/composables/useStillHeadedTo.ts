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
