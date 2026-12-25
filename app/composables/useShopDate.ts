import { SHOP_TIME_ZONE } from '~~/shared/constants/shopTime'

/**
 * Dates and times as text, in the page's language and the shop's time zone.
 *
 * The one way to write a date in a script: a formatter without a time zone
 * takes the server's in the HTML and the visitor's in the browser, so a visitor
 * abroad read another day than the shop's and Vue found another text than the
 * server's (#863). In a template, `<ShopTime>` writes the `<time>` element.
 *
 * `dateFormat` is read inside a computed or a template, so it follows the
 * language.
 */
export function useShopDate() {
  const { dateLocale } = useDateLocale()

  const dateFormat = (options: Omit<Intl.DateTimeFormatOptions, 'timeZone'>) =>
    new Intl.DateTimeFormat(dateLocale.value, { ...options, timeZone: SHOP_TIME_ZONE })

  /** `date` as text, e.g. `formatDate(order.createdAt, { dateStyle: 'medium' })`. */
  const formatDate = (date: string | number | Date, options: Omit<Intl.DateTimeFormatOptions, 'timeZone'>) =>
    dateFormat(options).format(new Date(date))

  return { dateFormat, formatDate }
}
