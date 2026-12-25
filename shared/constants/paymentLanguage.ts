/**
 * The cookie that keeps the language a shopper left for Viva's payment page in,
 * until they come back (`server/utils/paymentLanguage.ts`).
 *
 * A strictly necessary cookie: it serves the payment the shopper asked for,
 * holds a language and nothing about them, and tracks nothing (`cookieControl`
 * in nuxt.config.ts). It is sent to the return address only.
 */
export const PAYMENT_LANGUAGE_COOKIE = 'payment_language'

/** A day: Viva takes a payment on a link for at most 65534 s (Django's `MAX_PAYMENT_TIMEOUT`), so nobody comes back later than this. */
export const PAYMENT_LANGUAGE_COOKIE_MAX_AGE = 60 * 60 * 24
