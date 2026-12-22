/**
 * A shopper's invitation: the `?ref=<code>` of a friend's share link, kept in
 * this browser until the shopper signs up, then sent to Django with every
 * request that can create the account or prove its address. Django's half of
 * the rule: `docs/loyalty-referrals.md` in grooveshop-django-api.
 */

/** The query param of the share link Django builds (`SHARE_PARAMETER`). */
export const REFERRAL_PARAM = 'ref'

/**
 * A strictly necessary cookie: the visitor brought the code to get a reward
 * they asked for, and it tracks nothing (`cookieControl` in nuxt.config.ts).
 * It is set only while the store rewards the invited friend
 * (`referralTerms`), and the sign-up page drops it once the store does not
 * (`useReferralInvitation`).
 */
export const REFERRAL_COOKIE = 'referral-code'

/** The request header Django reads the code from (`CODE_HEADER`). */
export const REFERRAL_HEADER = 'X-Referral-Code'

/**
 * Thirty days: the time to make the account and open its confirmation email.
 * The cookie goes sooner, as soon as anyone signs in in this browser.
 */
export const REFERRAL_COOKIE_MAX_AGE = 60 * 60 * 24 * 30

/**
 * What Django's `ReferralCode.code` column can hold. Anything else is no
 * code: it is never stored, and never reaches a header, where a stray byte
 * would fail the signup it rides on.
 */
export const REFERRAL_CODE_PATTERN = /^[a-z0-9]{1,20}$/i
