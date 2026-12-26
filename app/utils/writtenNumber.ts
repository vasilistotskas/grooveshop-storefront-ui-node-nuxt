const escaped = (sign: string) => sign.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * The number a merchant wrote, read as the editor's language writes one:
 * in Greek "1.500" is a thousand and a half, "1,5" one and a half. A single
 * point or comma that can stand for no thousands ("1.5", "0.125") is where the
 * decimals start, whichever of the two the language uses. `undefined` for
 * anything that is no one number ("1.5.2"): it is never guessed at.
 */
export function writtenNumber(written: string, locale: string): number | undefined {
  const parts = new Intl.NumberFormat(locale).formatToParts(-10000.5)
  const signOf = (type: 'group' | 'decimal') => escaped(parts.find(part => part.type === type)?.value ?? '')
  const [group, decimal] = [signOf('group'), signOf('decimal')]
  const text = written.replace(/\s/g, '').replace('−', '-')
  if (new RegExp(`^[+-]?[1-9]\\d{0,2}(${group}\\d{3})+(${decimal}\\d*)?$`).test(text)) {
    return Number(text.replace(new RegExp(group, 'g'), '').replace(new RegExp(decimal), '.'))
  }
  return /^[+-]?(\d+[.,]?\d*|[.,]\d+)$/.test(text) ? Number(text.replace(',', '.')) : undefined
}
