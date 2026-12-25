/** Moves each time the tab's shopper does (`app/plugins/auth.ts`). */
export const SHOPPER_TURN_STATE = 'shopper-turn'

/**
 * For a request whose answer changes what the tab keeps or shows of the
 * shopper: ask before the request, and ask the answer once it is back. It is
 * false after a sign-in or a sign-out, or once another account has taken the
 * tab, so a late answer writes nothing of the shopper who asked. The same
 * account signed in again is another turn: the session before it is gone.
 */
export function useSameShopper() {
  const { user } = useUserSession()
  const turn = useState(SHOPPER_TURN_STATE, () => 0)
  return () => {
    const asked = user.value?.id
    const askedTurn = turn.value
    return () => user.value?.id === asked && turn.value === askedTurn
  }
}
