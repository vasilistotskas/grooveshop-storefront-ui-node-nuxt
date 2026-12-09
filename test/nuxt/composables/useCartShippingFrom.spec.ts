import { describe, it, expect, vi, beforeEach } from 'vitest'
import { defineComponent, h, ref, toValue } from 'vue'
import type { MaybeRefOrGetter } from 'vue'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { useCartStore } from '~/stores/cart'
import { makeCart, makeFreeShippingProgress } from '~~/test/fixtures/cart'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * The cart's "Μεταφορικά από X": Django's cheapest delivery of the cart as it
 * is (`/api/shipping/cart`), asked again when the cart changes and not at all
 * while it ships free, is empty, or the caller is not showing it.
 */
const call = vi.hoisted(() => ({
  key: (() => '') as () => string,
  enabled: (() => false) as () => boolean,
  estimate: null as null | { countryCode: string, price: number, currency: string, free: boolean },
}))

mockNuxtImport('useApi', () => (_url: string, options: { key: () => string, enabled: MaybeRefOrGetter<boolean> }) => {
  call.key = options.key
  call.enabled = () => toValue(options.enabled)
  return { data: ref({ estimate: call.estimate }) }
})

const cartWith = (overrides: Parameters<typeof makeCart>[0] = {}) =>
  makeCart({ items: [{ id: 1, quantity: 2 }], totalPrice: 20, ...overrides })

async function shippingFrom(options: { enabled?: boolean } = {}) {
  let result!: ReturnType<typeof useCartShippingFrom>
  await mountSuspended(defineComponent({
    setup() {
      result = useCartShippingFrom(options)
      return () => h('div')
    },
  }), { route: false })
  return result
}

describe('useCartShippingFrom', () => {
  beforeEach(() => {
    setTenant()
    setTenantFeatures({ cart: true })
    call.estimate = { countryCode: 'GR', price: 1.99, currency: 'EUR', free: false }
    useCartStore().cart = cartWith()
  })

  it('answers the cheapest delivery Django prices the cart at', async () => {
    const { from } = await shippingFrom()

    expect(call.enabled()).toBe(true)
    expect(from.value).toEqual({ price: 1.99, currency: 'EUR' })
  })

  it('asks again when a line, the total, the weight or a code changes', async () => {
    await shippingFrom()
    const first = call.key()

    useCartStore().cart = cartWith({ items: [{ id: 1, quantity: 3 }], totalPrice: 30 })
    expect(call.key()).not.toBe(first)

    const second = call.key()
    useCartStore().cart = cartWith({ items: [{ id: 1, quantity: 3 }], totalPrice: 30, appliedCouponCodes: ['SAVE'] })
    expect(call.key()).not.toBe(second)

    const third = call.key()
    useCartStore().cart = cartWith({ items: [{ id: 1, quantity: 3 }], totalPrice: 30, appliedCouponCodes: ['SAVE'], totalWeightGrams: 4200 })
    expect(call.key()).not.toBe(third)
  })

  it('says nothing and asks nothing while the cart ships free', async () => {
    useCartStore().cart = cartWith({ freeShippingProgress: makeFreeShippingProgress({ free: true }) })

    const { from, free } = await shippingFrom()

    expect(call.enabled()).toBe(false)
    expect(free.value).toBe(true)
    expect(from.value).toBeNull()
  })

  it('says free when Django prices the cart at nothing without a threshold', async () => {
    call.estimate = { countryCode: 'GR', price: 0, currency: 'EUR', free: true }

    const { from, free } = await shippingFrom()

    expect(free.value).toBe(true)
    expect(from.value).toBeNull()
  })

  it.each([
    { case: 'an empty cart', setup: () => { useCartStore().cart = makeCart({ items: [] }) }, options: {} },
    { case: 'a store without a cart', setup: () => setTenantFeatures({ cart: false }), options: {} },
    { case: 'a caller not showing it', setup: () => {}, options: { enabled: false } },
  ])('asks nothing for $case', async ({ setup, options }) => {
    setup()

    await shippingFrom(options)

    expect(call.enabled()).toBe(false)
  })
})
