/**
 * A delivery date as the product page prints it: the weekday in the page's
 * language and the day and month, "Thu 17/12".
 *
 * `date` is a calendar date, `YYYY-MM-DD`, that Django already worked out in
 * the store's own day (`estimatedDelivery`). It is read as that day in UTC
 * and printed in UTC, so neither the server's zone nor the visitor's moves it
 * to the day before or after.
 */
export function formatDeliveryDate(date: string, locale: string): string {
  const day = new Date(`${date}T00:00:00Z`)
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(day)
  return `${weekday} ${day.getUTCDate()}/${day.getUTCMonth() + 1}`
}
