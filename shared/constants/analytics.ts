/**
 * How long a reader must have been on a blog post before it counts as read
 * (`useArticleRead`). The other half of the rule is that the end of the text
 * has entered the viewport: this one keeps a flick to the bottom of the page
 * from counting.
 */
export const BLOG_READ_MIN_TIME_MS = 10_000
