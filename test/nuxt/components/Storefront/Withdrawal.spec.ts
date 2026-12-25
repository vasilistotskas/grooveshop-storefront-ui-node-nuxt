import { beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import Withdrawal from '~/components/Storefront/Withdrawal.vue'
import WebsideWithdrawal from '~/components/variants/webside/Storefront/Withdrawal.vue'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { trees } from '~~/test/helpers/trees'

/**
 * The guest's page of the withdrawal function: the form is there on every
 * store, one without a cart included, and an account holder, whose orders
 * it does not open, is sent to sign in.
 */
describe.each(trees(Withdrawal, WebsideWithdrawal))('$tree Storefront/Withdrawal', ({ C }) => {
  beforeEach(() => {
    setTenant({ availableLocales: ['el'] })
    setTenantFeatures({ cart: false, catalogue: false })
    clearNuxtData()
  })

  it('draws the guest\'s form and sends an account holder to their orders', async () => {
    const wrapper = await mountSuspended(C, { route: false })
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('Υπαναχώρηση από τη σύμβαση')
    // An order or a gift card: a purchase either way.
    expect(wrapper.text()).toContain('Δήλωσε ότι υπαναχωρείς από μια αγορά σου. Θα λάβεις επιβεβαίωση με email.')
    expect(wrapper.find('input[type="email"]').exists()).toBe(true)
    expect(wrapper.findAll('a').find(link => link.text() === 'Σύνδεση')?.attributes('href')).toBe('/account/orders')
  })
})
