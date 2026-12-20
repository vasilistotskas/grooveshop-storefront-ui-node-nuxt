/**
 * A sign-in dialog closes itself once the session arrives, and at once when
 * it arrived first: a lazily loaded dialog can mount after another tab has
 * signed the shopper in.
 */
export function useCloseOnSignIn(isOpen: Ref<boolean | undefined>) {
  const { loggedIn } = useUserSession()

  watch(loggedIn, () => {
    if (loggedIn.value) {
      isOpen.value = false
    }
  }, { immediate: true })
}
