import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import Card from '~/components/variants/webside/Order/Card.vue'
import { makeOrder } from '~~/test/fixtures/order'

describe('webside Order/Card', () => {
  // storefront #767: the words are the courier's; Django's `fullAddress` holds them.
  it('leaves out of the address the words of a street without a number', async () => {
    const order = makeOrder({ street: 'Πλατεία Χωριού', streetNumber: NO_STREET_NUMBER, addressLine2: '', zipcode: '10563', city: 'Αθήνα', fullAddress: `Πλατεία Χωριού ${NO_STREET_NUMBER}, 10563 Αθήνα` })

    const wrapper = await mountSuspended(Card, { route: false, props: { order } })

    expect(wrapper.get('p[title]').attributes('title')).toBe('Πλατεία Χωριού, 10563 Αθήνα')
    expect(wrapper.text()).toContain('Πλατεία Χωριού, 10563 Αθήνα')
    expect(wrapper.text()).not.toContain(NO_STREET_NUMBER)
  })
})
