import { describe, expect, it } from 'vitest'
import { mayBeThousands, twoReadings, writtenNumber } from '~/utils/writtenNumber'

/** The table of Django's `core.utils.numbers`, row by row (`tests/unit/core/test_numbers.py`): one rule in the admin and in the builder. */
describe('writtenNumber', () => {
  it.each([
    ['24,90', 24.9], ['24.90', 24.9], ['24', 24], [' 24,90 ', 24.9], ['1234,5', 1234.5], [',50', 0.5], ['.50', 0.5], ['0,125', 0.125], ['0.125', 0.125], ['1234.567', 1234.567],
    ['1.234,50', 1234.5], ['1,234.50', 1234.5], ['1.234,567', 1234.567], ['1.234.567', 1234567], ['1,234,567', 1234567], ['1.234.567,89', 1234567.89], ['-5,50', -5.5], ['-1.234,50', -1234.5], ['1.5', 1.5],
  ])('reads "%s" as %s', (typed, value) => {
    expect(writtenNumber(typed)).toBe(value)
  })

  it.each(['1.234', '1,234', '12.500', '999,000', '-1.234', ' 1.234 ', '1.500'])('does not choose between the two readings of "%s"', (typed) => {
    expect([writtenNumber(typed), mayBeThousands(typed)]).toEqual([undefined, true])
  })

  it.each(['24,', '24.', '1.23.45', '12,34,50', '1.234,50,00', '1.234.50', '1.2345,60', '0.123.456', '1 234,50', '1\u00A0234,50', '24,90 €', '12_50', '1e3', 'NaN', 'Infinity', '٢٤', '--5', 'abc', ',', ''])('refuses "%s"', (typed) => {
    expect([writtenNumber(typed), mayBeThousands(typed)]).toEqual([undefined, false])
  })

  it.each([
    ['1.000', { large: '1000', small: '1', clear: '1' }],
    ['1.500', { large: '1500', small: '1,5', clear: '1,5' }],
    ['1.234', { large: '1234', small: '1,234', clear: '1,2340' }],
    ['100.000', { large: '100000', small: '100', clear: '100' }],
  ])('says both readings of "%s", each of them read when it is written so', (typed, readings) => {
    expect(twoReadings(typed, ',')).toEqual(readings)
    expect([writtenNumber(readings.large), writtenNumber(readings.clear)]).toEqual([Number(readings.large), Number(readings.small.replace(',', '.'))])
  })
})
