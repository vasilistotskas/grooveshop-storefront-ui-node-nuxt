/** The state key; the auth plugin clears it on sign-out. */
export const ADDED_EMAIL_STATE = 'account:added-email'

/**
 * The address a signed-in shopper's tab last asked allauth to mail a
 * verification code to (adding or resending on their email addresses). The
 * code page names only this one: an address allauth lists unverified need not
 * be the one a code is pending for. Kept in this tab's memory only, and apart
 * from `useAuthAddress`, which fills the sign-in forms. Kept in lower case,
 * as Django stores it, so it compares with the list's.
 */
export function useAddedEmail() {
  const state = useState<string>(ADDED_EMAIL_STATE, () => '')
  return computed({
    get: () => state.value,
    set: (email: string) => {
      state.value = email.toLowerCase()
    },
  })
}
