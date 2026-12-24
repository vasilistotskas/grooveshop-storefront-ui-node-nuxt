import { describe, expect, it } from 'vitest'
import { isOrderPaid } from '~/utils/orderPayment'
import { makeOrder } from '~~/test/fixtures/order'

describe('isOrderPaid', () => {
  it.each([
    ['COMPLETED', 'stripe', true],
    // Part of a gift card or of points went back, then the rest was paid.
    ['PARTIALLY_REFUNDED', 'stripe', true],
    // A charge booked for review, then partly refunded: never marked paid.
    ['PARTIALLY_REFUNDED', '', false],
    ['PENDING', '', false],
    // Money that all went back is no longer a payment.
    ['REFUNDED', 'stripe', false],
  ] as const)('reads %s with the gateway "%s" as paid: %s', (paymentStatus, paymentMethod, paid) => {
    expect(isOrderPaid(makeOrder({ paymentStatus, paymentMethod }))).toBe(paid)
  })
})
