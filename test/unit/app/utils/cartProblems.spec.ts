import { describe, expect, it } from 'vitest'
import { cartLineProblem } from '~/utils/cartProblems'
import { makeCartItem } from '~~/test/fixtures/cart'

/** What the checkout refuses of a cart line, as Django judges it. */
describe('cartLineProblem', () => {
  it.each([
    ['a line within the stock', { quantity: 5, product: { stock: 5 } }, null],
    ['a line of more than there is', { quantity: 6, product: { stock: 5 } }, 'short'],
    ['a line with none left', { quantity: 1, product: { stock: 0 } }, 'sold_out'],
    ['a line whose product was switched off', { quantity: 1, product: { stock: 5, active: false } }, 'not_sold'],
    ['one that was switched off with none left', { quantity: 1, product: { stock: 0, active: false } }, 'not_sold'],
  ])('%s: %j is %s', (_line, line, problem) => {
    expect(cartLineProblem(makeCartItem(line))).toBe(problem)
  })
})
