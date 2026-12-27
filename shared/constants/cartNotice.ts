/**
 * What Django says once about a cart (`mergeWarning`: a sign-in or a shared
 * link brought products that did not fit), on its way to a page that can show
 * it (`useCartNotice`). The answer that carries it may be read while the server
 * draws a page, which then turns out to be a redirect, or by the route of a
 * link, which draws none.
 *
 * A strictly necessary cookie: it holds that one sentence, tracks nothing
 * (`cookieControl` in nuxt.config.ts) and goes as soon as it is shown.
 */
export const CART_NOTICE_COOKIE = 'cart-notice'

/** Ten minutes: the page that shows it follows at once. */
export const CART_NOTICE_COOKIE_MAX_AGE = 60 * 10
