/**
 * The refusal of marketing email on a sign-up form (`MarketingOptOut`), in
 * every design. The sign-up forms share one choice (`MARKETING_OPT_OUT_STATE`),
 * so it survives going from the password form to the passkey one and back; a
 * sign-out clears it for the next person (`plugins/auth.ts`).
 *
 * The form sends it in its own request; a sign-up through a
 * provider leaves the page, so `keepForProvider`, called as the shopper
 * chooses one, keeps the tick in a short-lived cookie the server sends to
 * Django with the request that makes the account (`marketingOptOutHeaders`).
 *
 * The box starts as that kept choice: a shopper who comes back from the
 * provider, or finishes the provider's sign-up on its own form, sees the tick
 * they left, and may take it back. Without one it starts unticked.
 */
export function useMarketingOptOut() {
  const kept = useCookie<string | null>(MARKETING_OPT_OUT_COOKIE, {
    // Not httpOnly: the sign-up forms read it back.
    secure: !import.meta.dev,
    sameSite: 'lax',
    maxAge: MARKETING_OPT_OUT_COOKIE_MAX_AGE,
    path: '/',
  })
  const marketingOptOut = useState(MARKETING_OPT_OUT_STATE, () => kept.value === MARKETING_OPT_OUT_REFUSED)

  function keepForProvider() {
    kept.value = marketingOptOut.value ? MARKETING_OPT_OUT_REFUSED : null
  }

  return { marketingOptOut, keepForProvider }
}
