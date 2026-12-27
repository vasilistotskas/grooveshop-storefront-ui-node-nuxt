/**
 * That Django left products out of a cart (`mergeWarning`: a sign-in or a
 * link brought more than fits), on its way to a page that can say so
 * (`useCartNotice`). The one answer that tells may be read while the server
 * draws a page, which then turns out to be a redirect, or by the route of a
 * link, which draws none.
 *
 * A strictly necessary cookie: it holds the fact alone, tracks nothing
 * (`cookieControl` in nuxt.config.ts) and goes as soon as it is said.
 */
export const CART_NOTICE_COOKIE = 'cart-notice'

/**
 * The cookie's one value. Never a sentence: the page has its own, in its own
 * language, and what a page reads another site under the same domain can write.
 */
export const CART_NOTICE_LEFT_OUT = 'left-out'

/** Ten minutes: the page that says it follows at once. */
export const CART_NOTICE_COOKIE_MAX_AGE = 60 * 10
