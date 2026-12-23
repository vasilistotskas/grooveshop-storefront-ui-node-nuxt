/** The state key; the auth plugin clears it once the shopper is signed in. */
export const AUTH_ADDRESS_STATE = 'auth:address'

/**
 * The address the shopper last gave a sign-in or sign-up step, so that a
 * step which has ended can start again with it filled in (`AuthStepEnded`,
 * read by `useLogin`). It is kept in this tab's memory only: never in the
 * page's address, its history or a log.
 */
export function useAuthAddress() {
  return useState<string>(AUTH_ADDRESS_STATE, () => '')
}
