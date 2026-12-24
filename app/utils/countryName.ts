/**
 * The name, in `locale`, of the country `value` is the code of. A value
 * that is no code (a merchant types the field) is printed as written, as
 * Django prints it on its documents.
 */
export function countryDisplayName(value: string, locale: string): string {
  if (!/^[a-z]{2}$/i.test(value)) return value
  return new Intl.DisplayNames([locale], { type: 'region' }).of(value.toUpperCase()) ?? value
}
