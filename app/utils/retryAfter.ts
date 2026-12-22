/** The shortest wait: an answer that gives none, or none that can be read, still gets one. */
export const RETRY_AFTER_MIN_SECONDS = 5

/** The longest wait a page holds a shopper to; the server refuses again if it is too soon. */
export const RETRY_AFTER_MAX_SECONDS = 120

/**
 * How many seconds a `Retry-After` asks to wait, in either form RFC 9110
 * §10.2.3 allows (a number of seconds, or an HTTP date), within the two limits
 * above.
 */
export function retryAfterSeconds(header: string | null | undefined, now = Date.now()): number {
  const value = header?.trim() ?? ''
  let seconds = 0
  if (/^\d+$/.test(value)) seconds = Number(value)
  // `Date.parse` reads almost any text as some date: an HTTP date ends in GMT.
  else if (value.endsWith(' GMT')) seconds = Math.ceil((Date.parse(value) - now) / 1000) || 0
  return Math.min(Math.max(seconds, RETRY_AFTER_MIN_SECONDS), RETRY_AFTER_MAX_SECONDS)
}
