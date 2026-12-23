/**
 * A shopper's refusal of marketing email (`MarketingOptOut`), ticked on a
 * sign-up form and carried through a sign-up with Google or another provider:
 * that leaves the form behind and may make the account with no form at all.
 */

/**
 * A strictly necessary cookie: it keeps the visitor's own legal choice (Law
 * 3471/2006 art. 11(3)) from the box to the account it is about, and tracks
 * nothing (`cookieControl` in nuxt.config.ts). It is written only when a
 * provider is chosen with the box ticked (`keepMarketingOptOutForProvider`),
 * and goes as soon as anyone signs in in this browser (`processAllAuthSession`).
 */
export const MARKETING_OPT_OUT_COOKIE = 'marketing-opt-out'

/** The cookie's one value; without a refusal there is no cookie. */
export const MARKETING_OPT_OUT_REFUSED = 'refused'

/** Thirty minutes: the time to sign in at the provider and finish the sign-up. */
export const MARKETING_OPT_OUT_COOKIE_MAX_AGE = 60 * 30

/** The `useState` key of the choice the sign-up forms of one visit share. */
export const MARKETING_OPT_OUT_STATE = 'marketing-opt-out'

/** The request header Django reads the refusal from, as `1`. */
export const MARKETING_OPT_OUT_HEADER = 'X-Marketing-Opt-Out'
