import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'

const { gtag, googleTag } = vi.hoisted(() => {
  const gtag = vi.fn()
  return {
    gtag,
    googleTag: { gaId: 'G-TEST123456' },
  }
})

mockNuxtImport('useGoogleTag', () => () => ({
  gaId: googleTag.gaId,
  gtag,
}))

beforeEach(() => {
  googleTag.gaId = 'G-TEST123456'
})

describe('useGA4', () => {
  it('forwards trackCheckoutError to gtag as checkout_error when provisioned', () => {
    const ga4 = useGA4()

    ga4.trackCheckoutError({ error_code: 'total_changed', step: 'payment' })

    expect(gtag).toHaveBeenCalledExactlyOnceWith('event', 'checkout_error', {
      error_code: 'total_changed',
      step: 'payment',
    })
  })

  it('forwards trackAddShippingInfo to gtag as add_shipping_info when provisioned', () => {
    const ga4 = useGA4()

    ga4.trackAddShippingInfo({
      currency: 'EUR',
      value: 50,
      shipping_tier: 'BOX NOW',
      items: [{ item_id: '1', item_name: 'Product 1', price: 50, quantity: 1 }],
    })

    expect(gtag).toHaveBeenCalledExactlyOnceWith('event', 'add_shipping_info', {
      currency: 'EUR',
      value: 50,
      shipping_tier: 'BOX NOW',
      items: [{ item_id: '1', item_name: 'Product 1', price: 50, quantity: 1 }],
    })
  })

  it('short-circuits when the store has no GA4 measurement id', () => {
    googleTag.gaId = ''
    const ga4 = useGA4()

    ga4.trackCheckoutError({ error_code: 'FAILED', step: 'payment_return' })

    expect(ga4.isProvisioned).toBe(false)
    expect(gtag).not.toHaveBeenCalled()
  })
})
