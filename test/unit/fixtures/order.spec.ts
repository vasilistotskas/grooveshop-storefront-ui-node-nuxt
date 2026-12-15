import { describe, expect, it } from 'vitest'

import { zAnalyticsPurchase, zOrder, zOrderDetail, zOrderItemDetail } from '~~/shared/openapi/zod.gen'
import { makeAnalyticsPurchase, makeOrder, makeOrderItem, makeOrderListItem } from '~~/test/fixtures/order'
import { problems } from '~~/test/unit/fixtures/strictSchema'

/**
 * Parsed strictly (an unknown key is a renamed field) so the next
 * schema change fails here, naming the field, rather than as a payment
 * spec passing against an order Django cannot send.
 */
describe('makeAnalyticsPurchase', () => {
  it('is a valid AnalyticsPurchase with a populated item', () => {
    const purchase = makeAnalyticsPurchase()

    expect(problems(zAnalyticsPurchase, purchase)).toEqual([])
    expect(purchase.items).toHaveLength(1)
  })

  it('stays valid with a discounted item', () => {
    const purchase = makeAnalyticsPurchase({
      items: [{ itemId: '1', itemName: 'Κούπα', quantity: 2, price: 15.24, discount: 3.06 }],
    })

    expect(problems(zAnalyticsPurchase, purchase)).toEqual([])
  })
})

describe('makeOrder', () => {
  it('builds a default order that parses through zOrderDetail', () => {
    expect(problems(zOrderDetail, makeOrder())).toEqual([])
  })

  it('derives the uuid from the id, so two orders never share one', () => {
    const [a, b] = [makeOrder({ id: 1 }), makeOrder({ id: 2 })]

    expect(problems(zOrderDetail, b)).toEqual([])
    expect(a.uuid).not.toBe(b.uuid)
  })

  it('parses as a paid online order', () => {
    const order = makeOrder({
      payWayKey: 'STRIPE',
      isOnlinePayment: true,
      isCollectedOnDelivery: false,
      paymentStatus: 'COMPLETED',
      isPaid: true,
      amountDue: 42,
    })

    expect(problems(zOrderDetail, order)).toEqual([])
  })
})

describe('makeOrderListItem', () => {
  it('builds a default list row that parses through zOrder', () => {
    expect(problems(zOrder, makeOrderListItem())).toEqual([])
  })

  it('shares its uuid with the detail of the same order', () => {
    expect(makeOrderListItem({ id: 42 }).uuid).toBe(makeOrder({ id: 42 }).uuid)
  })

  it('parses as a shipped, paid, no-longer-cancellable order', () => {
    const order = makeOrderListItem({
      status: 'SHIPPED',
      statusDisplay: 'Απεστάλη',
      isPaid: true,
      paymentStatus: 'COMPLETED',
      canBeCanceled: false,
    })

    expect(problems(zOrder, order)).toEqual([])
  })
})

describe('makeOrderItem', () => {
  it('parses strictly', () => {
    expect(problems(zOrderItemDetail, makeOrderItem())).toEqual([])
  })

  it('gives two lines distinct uuids and products', () => {
    const [a, b] = [makeOrderItem(), makeOrderItem({ id: 2 })]

    expect(b.uuid).not.toBe(a.uuid)
    expect(b.product.id).not.toBe(a.product.id)
  })
})
