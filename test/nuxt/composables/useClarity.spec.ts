/**
 * useClarity (app/composables/useClarity.ts): the purchase event and the
 * checkout-step tag, sent only for a store with a Clarity project and only
 * on public addresses once the shopper has allowed analytics.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { setTenant } from '~~/test/helpers/tenant'

const { clarity, scriptClarityMock, consent } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  const clarity = vi.fn()
  return {
    clarity,
    scriptClarityMock: vi.fn(() => ({ proxy: { clarity } })),
    consent: { given: ref(false), enabled: ref<string[]>([]) },
  }
})
mockNuxtImport('useScriptClarity', () => scriptClarityMock)
mockNuxtImport('useCookieControl', () => () => ({
  isConsentGiven: consent.given,
  cookiesEnabledIds: consent.enabled,
}))

const allow = (...categories: string[]) => {
  consent.given.value = true
  consent.enabled.value = categories
}

beforeEach(() => {
  consent.given.value = false
  consent.enabled.value = []
  setTenant({ clarityProjectId: 'z8z79wsqeu' })
})

describe('useClarity', () => {
  it('blocks both calls on the private return link and allows the purchase on the public confirmation', async () => {
    allow('analytics_storage')
    await useRouter().replace('/checkout/success/order-uuid')
    const { trackPurchase, setCheckoutStep, canTrack } = useClarity()

    trackPurchase()
    setCheckoutStep('payment')
    expect(clarity.mock.calls).toEqual([])
    expect(canTrack.value).toBe(false)

    await useRouter().replace('/checkout/success')
    trackPurchase()
    expect(clarity.mock.calls).toEqual([['event', 'purchase']])
  })

  it('joins the store\'s own project without a trigger of its own, so only the consent loads it', () => {
    useClarity()

    expect(scriptClarityMock).toHaveBeenCalledExactlyOnceWith({
      id: 'z8z79wsqeu',
      scriptOptions: { trigger: 'manual', bundle: false },
    })
  })

  it('sends the purchase event and the checkout step once analytics are allowed', () => {
    allow('analytics_storage')
    const { trackPurchase, setCheckoutStep } = useClarity()

    trackPurchase()
    setCheckoutStep('payment')

    expect(clarity.mock.calls).toEqual([
      ['event', 'purchase'],
      ['set', 'checkout_step', 'payment'],
    ])
  })

  it('sends nothing before the visitor has answered the banner', () => {
    consent.enabled.value = ['analytics_storage']
    const { trackPurchase, setCheckoutStep, canTrack } = useClarity()

    trackPurchase()
    setCheckoutStep('details')

    expect(canTrack.value).toBe(false)
    expect(clarity).not.toHaveBeenCalled()
  })

  it('sends nothing to a visitor who allowed ads but not analytics', () => {
    allow('ad_storage')
    const { trackPurchase, setCheckoutStep } = useClarity()

    trackPurchase()
    setCheckoutStep('delivery')

    expect(clarity).not.toHaveBeenCalled()
  })

  it('stops when analytics consent is withdrawn', () => {
    allow('analytics_storage')
    const { trackPurchase, canTrack } = useClarity()
    allow()

    trackPurchase()

    expect(canTrack.value).toBe(false)
    expect(clarity).not.toHaveBeenCalled()
  })

  it('does nothing for a store with no Clarity project', () => {
    setTenant({ clarityProjectId: '' })
    allow('analytics_storage')
    const { trackPurchase, setCheckoutStep, canTrack } = useClarity()

    trackPurchase()
    setCheckoutStep('payment')

    expect(canTrack.value).toBe(false)
    expect(scriptClarityMock).not.toHaveBeenCalled()
    expect(clarity).not.toHaveBeenCalled()
  })
})
