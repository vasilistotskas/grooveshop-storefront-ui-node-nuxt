import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import WebsideOrderCard from '~/components/variants/webside/Order/Card.vue'
import { makeOrderListItem } from '~~/test/fixtures/order'
import { inlineCopy } from '~~/test/helpers/inlineCopy'

/** The order card of webside's order list: the badge that says an order is paid. */
describe('webside order card', () => {
  const PAID = inlineCopy('app/components/variants/webside/Order/Card.vue').paid

  it.each([
    { paymentStatus: 'COMPLETED', paymentMethod: 'stripe', paid: true },
    { paymentStatus: 'PARTIALLY_REFUNDED', paymentMethod: 'stripe', paid: true },
    // A charge booked for review, partly refunded: never marked paid.
    { paymentStatus: 'PARTIALLY_REFUNDED', paymentMethod: '', paid: false },
  ] as const)('says paid ($paid) for $paymentStatus with the gateway "$paymentMethod"', async ({ paymentStatus, paymentMethod, paid }) => {
    const order = makeOrderListItem({ paymentStatus, paymentMethod, isPaid: paymentStatus === 'COMPLETED', canBeCanceled: false })
    const wrapper = await mountSuspended(WebsideOrderCard, { props: { order }, route: false })

    expect(wrapper.findAllComponents({ name: 'UBadge' }).some(badge => badge.props('label') === PAID)).toBe(paid)
  })
})
