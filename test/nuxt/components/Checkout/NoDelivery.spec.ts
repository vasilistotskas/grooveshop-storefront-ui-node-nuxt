import { describe, it, expect, beforeEach } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { ref } from 'vue'
import CheckoutNoDelivery from '~/components/Checkout/NoDelivery.vue'
import noDeliverySource from '~/components/Checkout/NoDelivery.vue?raw'
import { componentTexts } from '~~/test/helpers/componentTexts'

const identity = ref<{ phone?: string | null, email?: string | null } | null>(null)
mockNuxtImport('useMerchantIdentity', () => () => ({ identity }))

const texts = componentTexts(noDeliverySource, 'Checkout/NoDelivery.vue')

beforeEach(() => {
  identity.value = null
})

describe('Checkout/NoDelivery', () => {
  it('explains that the store takes no deliveries and links to contact and cart', async () => {
    const wrapper = await mountSuspended(CheckoutNoDelivery, { route: false })

    expect(wrapper.get('h2').text()).toBe(texts.t('title'))
    expect(wrapper.text()).toContain(texts.t('lead'))
    expect(wrapper.get('a[href="/contact"]').text()).toBe(texts.t('contact'))
    expect(wrapper.get('a[href="/cart"]').text()).toBe(texts.t('back_to_cart'))
    expect(wrapper.find('a[href^="tel:"]').exists()).toBe(false)
    expect(wrapper.find('a[href^="mailto:"]').exists()).toBe(false)
  })

  it('shows the store phone and email when published', async () => {
    identity.value = { phone: '+30 210 123 4567', email: 'shop@example.com' }
    const wrapper = await mountSuspended(CheckoutNoDelivery, { route: false })

    expect(wrapper.get('a[href="tel:+302101234567"]').text()).toBe('+30 210 123 4567')
    expect(wrapper.get('a[href="mailto:shop@example.com"]').text()).toBe('shop@example.com')
  })
})
