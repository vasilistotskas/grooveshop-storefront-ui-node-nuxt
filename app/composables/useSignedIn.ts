/**
 * Whether the shopper is signed in, for what acts on the answer (a page's
 * guard, a press on a like): it comes once it is known.
 *
 * A page served from Nitro's cache is drawn for nobody, and nuxt-auth-utils
 * reads the visitor's session once the page is live (`ready`). Until then
 * `loggedIn` is false, which is no answer yet: taken for a guest, a signed-in
 * shopper who pressed early was sent to sign in (#965). Whatever draws the
 * session follows `loggedIn` itself (`useSessionAfterHydration`).
 *
 * On a private page's preview nobody's session is read: the sample visitor is
 * there from the start.
 */
export function useSignedIn(): () => Promise<boolean> {
  const { loggedIn, ready } = useUserSession()
  const preview = usePrivatePreview()

  return async () => {
    if (!ready.value && !preview) {
      await until(ready).toBe(true)
      // What a component was handed of the session follows on its next render.
      await nextTick()
    }
    return loggedIn.value
  }
}
