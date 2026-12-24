import { describe, expect, it } from 'vitest'
import { acceptedPayments } from '~/utils/acceptedPayments'

const name = (key: string) => ({ CREDIT_CARD: 'Card', PAY_ON_DELIVERY: 'Cash on delivery' })[key] ?? key

describe('acceptedPayments', () => {
  it('names each way once, in the store\'s order, whoever processes it', () => {
    expect(acceptedPayments([{ key: 'CREDIT_CARD' }, { key: 'PAY_ON_DELIVERY' }, { key: 'CREDIT_CARD' }], name, null))
      .toEqual(['Card', 'Cash on delivery'])
  })

  it('adds the gift card of a store that sells them, and skips a pay way without a key', () => {
    expect(acceptedPayments([{ key: null }, {}, { key: 'CREDIT_CARD' }], name, 'Gift card'))
      .toEqual(['Card', 'Gift card'])
  })
})
