import { describe, it, expect } from 'vitest'
import { mountSuspended, mockComponent } from '@nuxt/test-utils/runtime'
import type { Component } from 'vue'
import OnlinePaymentView from '~/components/Checkout/OnlinePaymentView.vue'
import WebsideOnlinePaymentView from '~/components/variants/webside/Checkout/OnlinePaymentView.vue'
import { trees } from '~~/test/helpers/trees'
import { makeOrder } from '~~/test/fixtures/order'
import type { PaymentProviderEnum } from '~~/shared/openapi/types.gen'

/**
 * Shown once the order exists, whichever provider takes the payment: the order
 * it is for, and what is forwarded from the provider's part, which has a spec
 * of its own (`HostedPayment.spec.ts`) and is here a button that fires its events.
 */
mockComponent('CheckoutHostedPayment', {
  props: { order: { type: Object, required: true }, provider: { type: String, required: true } },
  emits: ['error', 'redirecting'],
  template: '<button data-hosted :data-provider="provider" :data-order="order.id" @click="$emit(\'error\', \'failed\')">pay</button>',
})

const mountView = (C: Component, provider: PaymentProviderEnum = 'viva_wallet') =>
  mountSuspended(C, { route: false, attachTo: document.body, props: { order: makeOrder({ id: 4812 }), provider } })

describe.each(trees(OnlinePaymentView, WebsideOnlinePaymentView))('$tree Checkout/OnlinePaymentView', ({ C }) => {
  it('names the order it is collecting for, and takes the focus on its heading as it opens', async () => {
    const wrapper = await mountView(C)

    expect(wrapper.text()).toContain('#4812')
    expect(document.activeElement).toBe(wrapper.get('h2').element)
  })

  it.each(['stripe', 'viva_wallet'] as const)('hands the order to %s and forwards its failure', async (provider) => {
    const wrapper = await mountView(C, provider)

    const hosted = wrapper.get('[data-hosted]')
    expect([hosted.attributes('data-provider'), hosted.attributes('data-order')]).toEqual([provider, '4812'])
    await hosted.trigger('click')
    expect(wrapper.emitted('payment-error')).toEqual([['failed']])
  })

  it('goes back to the form', async () => {
    const wrapper = await mountView(C)

    await wrapper.findAll('button').find(button => button.text() === 'Επιστροφή')!.trigger('click')

    expect(wrapper.emitted('back-to-form')).toHaveLength(1)
  })
})
