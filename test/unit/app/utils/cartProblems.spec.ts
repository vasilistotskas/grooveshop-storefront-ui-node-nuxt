import { describe, expect, it } from 'vitest'
import { cartLineProblem } from '~/utils/cartProblems'
import { makeCartItem } from '~~/test/fixtures/cart'

/** What the checkout refuses of a cart line, by Django's word on it and never by its product's stock. */
describe('cartLineProblem', () => {
  it.each([
    ['a line within what the cart can have', { quantity: 5, availableQuantity: 5 }, null],
    ['a line of more than that', { quantity: 6, availableQuantity: 5 }, 'short'],
    ['one that others hold a part of', { quantity: 10, availableQuantity: 8, product: { stock: 10 } }, 'short'],
    ['one with none left', { quantity: 1, availableQuantity: 0 }, 'none_available'],
    ['one whose every unit others hold', { quantity: 1, availableQuantity: 0, product: { stock: 10 } }, 'none_available'],
    ['one whose last units the shopper\'s own unpaid order took', { quantity: 10, availableQuantity: 10, product: { stock: 0 } }, null],
    ['a product that is not sold any more', { quantity: 1, isPurchasable: false, availableQuantity: 0 }, 'not_sold'],
    ['a deleted one, which stays active and in stock', { quantity: 1, isPurchasable: false, availableQuantity: 0, product: { active: true, stock: 5 } }, 'not_sold'],
  ])('%s: %j is %s', (_line, line, problem) => {
    expect(cartLineProblem(makeCartItem(line))).toBe(problem)
  })
})
