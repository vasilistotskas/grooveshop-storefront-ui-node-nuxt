/**
 * For a signed-in shopper's request whose answer changes what the tab keeps or
 * shows: ask before the request, and ask the answer once it is back. It is
 * false after a sign-out, or once another account has taken the tab, so a late
 * answer writes nothing of the shopper who asked.
 */
export function useSameShopper() {
  const { user } = useUserSession()
  return () => {
    const asked = user.value?.id
    return () => user.value?.id === asked
  }
}
