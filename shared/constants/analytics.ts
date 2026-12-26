/**
 * The header the browser sends the id of its pixel event in, so the server's
 * copy of the same event carries it and Meta counts the two once.
 */
export const META_EVENT_ID_HEADER = 'X-Meta-Event-Id'

/**
 * The state key holding the Meta CompleteRegistration event id minted when a
 * sign-up request starts, so the auth plugin reuses it when Django answers
 * `meta.signed_up` (after email-code verification or a provider sign-up) and
 * Meta deduplicates the browser and server legs.
 */
export const SIGNUP_META_EVENT_ID_STATE = 'auth:signup-meta-event-id'

/**
 * How long a reader must have been on a blog post before it counts as read
 * (`useArticleRead`). The other half of the rule is that the end of the text
 * has entered the viewport: this one keeps a flick to the bottom of the page
 * from counting.
 */
export const BLOG_READ_MIN_TIME_MS = 10_000
