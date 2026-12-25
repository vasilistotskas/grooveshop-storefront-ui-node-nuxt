import { SHOP_TIME_ZONE } from '../constants/shopTime'

const DAY = new Intl.DateTimeFormat('en-US', { timeZone: SHOP_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })

/** The calendar day of `time` in the shop, `YYYY-MM-DD`: the same in the server's render and in a browser anywhere. */
export function shopDay(time: string | number | Date): string {
  const parts = Object.fromEntries(DAY.formatToParts(new Date(time)).map(({ type, value }) => [type, value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}

/**
 * The last moment of what ends at `end`, which is no longer part of it: an
 * offer until 00:00 of the 2nd ends on the 1st. For the DAY something ends on; a
 * text that states the hour states `end` itself.
 */
export const lastMoment = (end: string | number | Date) => new Date(new Date(end).getTime() - 1)

/** The year it is in the shop, as a footer's copyright writes it. */
export const shopYear = () => shopDay(Date.now()).slice(0, 4)
