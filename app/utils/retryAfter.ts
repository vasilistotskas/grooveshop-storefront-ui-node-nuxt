/** The shortest wait: an answer that gives none, or none that can be read, still gets one. */
export const RETRY_AFTER_MIN_SECONDS = 5

/** The longest wait a page holds a shopper to; the server refuses again if it is too soon. */
export const RETRY_AFTER_MAX_SECONDS = 120

/** The asctime form of an HTTP date, `Sun Nov  6 08:49:37 1994`, which names no zone. */
const ASCTIME_DATE = /^[A-Z][a-z]{2} [A-Z][a-z]{2} [ \d]\d \d{2}:\d{2}:\d{2} \d{4}$/

/**
 * An HTTP date as a time, `NaN` for any other text. RFC 9110 §5.6.7 has a
 * recipient accept three forms: two end in GMT, and asctime's is GMT without
 * saying so. Anything else is refused here, because `Date.parse` reads almost
 * any text as some date.
 */
function parseHttpDate(value: string): number {
  if (ASCTIME_DATE.test(value)) return Date.parse(`${value} GMT`)
  return value.endsWith(' GMT') ? Date.parse(value) : Number.NaN
}

/**
 * How many seconds a `Retry-After` asks to wait, in either form RFC 9110
 * §10.2.3 allows (a number of seconds, or an HTTP date), within the two limits
 * above.
 */
export function retryAfterSeconds(header: string | null | undefined, now = Date.now()): number {
  const value = header?.trim() ?? ''
  const seconds = /^\d+$/.test(value)
    ? Number(value)
    : Math.ceil((parseHttpDate(value) - now) / 1000) || 0
  return Math.min(Math.max(seconds, RETRY_AFTER_MIN_SECONDS), RETRY_AFTER_MAX_SECONDS)
}
