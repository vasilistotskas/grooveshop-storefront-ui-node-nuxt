import { describe, expect, it } from 'vitest'
import { writtenNumber } from '~/utils/writtenNumber'

describe('writtenNumber', () => {
  it.each([
    ['1.5', 1.5], ['1,5', 1.5], ['1.500', 1500], ['1.234,56', 1234.56], ['1.234.567', 1234567], ['0.125', 0.125], ['-0,5', -0.5], ['−3', -3], ['1 234', 1234], [',5', 0.5], ['5,', 5], ['12.34', 12.34], ['1234,5', 1234.5],
    ['1.5.2', undefined], ['1,5,2', undefined], ['1.23,4', undefined], ['1,234.5', undefined], ['πέντε', undefined], ['', undefined], ['.', undefined], ['-', undefined],
  ])('reads "%s" in Greek as %s', (written, value) => {
    expect(writtenNumber(written, 'el')).toBe(value)
  })

  it.each([['1,5', 1.5], ['1.5', 1.5], ['1,500', 1500], ['1.500', 1.5], ['1,234.56', 1234.56], ['1.234,56', undefined]])('reads "%s" in English as %s', (written, value) => {
    expect(writtenNumber(written, 'en')).toBe(value)
  })
})
