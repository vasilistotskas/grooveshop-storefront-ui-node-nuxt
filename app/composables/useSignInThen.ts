/**
 * A guest's tap on something that needs an account (a favourite, a like, a comment reply):
 * it opens the sign-in, and `resume` runs ONCE when the shopper has signed
 * in, in place of the tap they made.
 *
 * `open` is the drawing's `v-model` on its sign-in dialog and `ask` opens
 * it. The dialog closes itself once the session arrives (`useCloseOnSignIn`),
 * so a close WITH a session is the sign-in and a close WITHOUT one is a
 * cancel, which drops the intent: a sign-in some other way later does not
 * run it. Leaving the page for two-step verification or a social provider
 * also drops the pending action by design.
 *
 * `resume` runs after the next render, so what the caller derives from the
 * session (a user id passed down as a prop) has caught up.
 */
export function useSignInThen(resume: () => Promise<void>) {
  const { loggedIn } = useUserSession()
  const open = ref(false)
  let pending = false

  watch(open, (isOpen) => {
    if (!isOpen && !loggedIn.value) pending = false
  })

  watch(loggedIn, async (signedIn) => {
    if (!signedIn || !pending) return
    pending = false
    await nextTick()
    await resume()
  })

  const ask = () => {
    pending = true
    open.value = true
  }

  return { open, ask }
}
