/** 1.250 is 1250 to one person and 1,25 to another; 0.250 is one number. */
const MAY_BE_THOUSANDS = /^[+-]?[1-9]\d{0,2}[.,]\d{3}$/
const ONE_MARK = /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/
const GROUPED = /^[+-]?[1-9]\d{0,2}(?:(?:\.\d{3})+(?:,\d+)?|(?:,\d{3})+(?:\.\d+)?)$/

/** Whether the one mark in a typed number can stand before thousands or before decimals: nobody can tell which was meant. */
export const mayBeThousands = (typed: string) => MAY_BE_THOUSANDS.test(typed.trim())

/**
 * The number a person typed, by the marks in it and never by the language:
 * Greek writes 1.234,50 and English 1,234.50, and staff type both. The rule
 * and its table are Django's (`core.utils.numbers`), so the store's admin and
 * the builder read alike. `undefined` for what is no one number to everybody:
 * "1.5.2", "24," and the two readings of `mayBeThousands`.
 */
export function writtenNumber(typed: string): number | undefined {
  const text = typed.trim()
  if (mayBeThousands(text)) return undefined
  if (ONE_MARK.test(text)) return Number(text.replace(',', '.'))
  if (!GROUPED.test(text)) return undefined
  // The first mark parts the thousands, so any other is the decimals'.
  const thousands = text.match(/[.,]/)![0]
  return Number(text.replaceAll(thousands, '').replace(',', '.'))
}

/** The two numbers a text of `mayBeThousands` can be, and how to write the second so that nobody doubts it: four decimals are nobody's thousands. */
export function twoReadings(typed: string, mark: string): { large: string, small: string, clear: string } {
  const text = typed.trim().replace(/[.,]/, mark)
  const small = text.replace(/0+$/, '')
  const trimmed = small.endsWith(mark) ? small.slice(0, -1) : small
  return { large: text.replace(mark, ''), small: trimmed, clear: trimmed.length < text.length ? trimmed : `${text}0` }
}
