import type { RouteLocationNormalized } from 'vue-router'

/**
 * Whether the shopper is signed in, for what acts on the answer (a press on a
 * like, a language kept): it comes once it is known.
 *
 * A page served from Nitro's cache is drawn for nobody, and nuxt-auth-utils
 * reads the visitor's session once the page is live (`ready`). Until then
 * `loggedIn` is false, which is no answer yet: taken for a guest, a signed-in
 * shopper who pressed early was sent to sign in (#965). Whatever draws the
 * session follows `loggedIn` itself (`useSessionAfterHydration`).
 *
 * A session that could not be read is no answer either (`error`: a guest's is
 * read as empty): it is read once more for each that asks, and whoever then
 * still cannot be told is a guest.
 *
 * On a private page's preview nobody's session is read: the sample visitor is
 * there from the start.
 */
export function useSignedIn(): () => Promise<boolean> {
  const { loggedIn, ready, error, status, fetch } = useUserSession()
  const preview = usePrivatePreview()

  return async () => {
    const known = (ready.value && !error.value) || preview
    if (!known) {
      await until(ready).toBe(true)
      if (error.value) {
        // One reading for all that ask at once: the answer of an earlier one is dropped.
        if (status.value === 'pending') await until(status).not.toBe('pending')
        else await fetch()
      }
      // What a component was handed of the session follows on its next render.
      await nextTick()
    }
    return loggedIn.value
  }
}

/**
 * The same for what takes the shopper to another page (a page's guard, on the
 * way to `at`; a component of the page `at`): `undefined` once they have gone
 * elsewhere meanwhile. Vue Router follows a redirect of a navigation that a
 * later one has replaced, so a press the shopper gave up on would pull them off
 * the page they chose next. A guard answers that with nothing, never `false`:
 * the router then cancels it, and `false` would rewind a step back.
 */
export function useSignedInAt(at: RouteLocationNormalized): () => Promise<boolean | undefined> {
  const signedIn = useSignedIn()
  const navigation = navigationTargetOf(useNuxtApp())
  const { currentRoute } = useRouter()

  return async () => {
    const member = await signedIn()
    // One request is one navigation: the server has none to give up on.
    return import.meta.server || navigation.leadsTo(at, currentRoute.value) ? member : undefined
  }
}
