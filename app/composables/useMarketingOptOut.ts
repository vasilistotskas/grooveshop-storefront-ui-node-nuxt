/**
 * The refusal of marketing email on a sign-up form (`MarketingOptOut`), in
 * every design. The sign-up forms share one choice (`MARKETING_OPT_OUT_STATE`),
 * so it survives going from the password form to the passkey one and back; a
 * sign-out clears it for the next person (`plugins/auth.ts`).
 *
 * The form sends it in its own request; a sign-up through a provider goes
 * through `keepMarketingOptOutForProvider` instead.
 *
 * The box starts as the choice kept there: a shopper who comes back from the
 * provider, or finishes the provider's sign-up on its own form, sees the tick
 * they left, and may take it back. Without one it starts unticked.
 */
export function useMarketingOptOut() {
  const kept = useCookie(MARKETING_OPT_OUT_COOKIE, { readonly: true })
  const marketingOptOut = useState(MARKETING_OPT_OUT_STATE, () => kept.value === MARKETING_OPT_OUT_REFUSED)

  return { marketingOptOut }
}

/**
 * Keeps the choice of this visit's sign-up forms for a sign-in with a
 * provider, which may make the account with no form at all: a tick goes into
 * a short-lived cookie the server sends to Django with the request that makes
 * the account (`marketingOptOutHeaders`), a tick taken back drops it. Every
 * provider sign-in calls it, on whichever page it starts: the buttons
 * (`useSocialProviders`) and One Tap (`setupSocialLogin`).
 *
 * A visit that opened no sign-up form has no choice to keep, and leaves a
 * cookie from an earlier one as it is. The state is read without an
 * initialiser, never through `useMarketingOptOut`: called outside a component,
 * that one's would stay registered for the life of the app, and the sign-out's
 * `clearNuxtState` would run it and bring the refusal back for the next person.
 *
 * The cookie is written on the next tick, as every `useCookie` write is.
 */
export function keepMarketingOptOutForProvider() {
  const refused = useState<boolean | undefined>(MARKETING_OPT_OUT_STATE).value
  if (refused === undefined) return
  const kept = useCookie<string | null>(MARKETING_OPT_OUT_COOKIE, {
    // Not httpOnly: the sign-up forms read it back.
    secure: !import.meta.dev,
    sameSite: 'lax',
    maxAge: MARKETING_OPT_OUT_COOKIE_MAX_AGE,
    path: '/',
  })
  kept.value = refused ? MARKETING_OPT_OUT_REFUSED : null
}
