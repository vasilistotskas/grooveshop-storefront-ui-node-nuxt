/**
 * Opening `/checkout` with an empty cart sends the shopper to the cart page
 * (not home) while keeping the relevant toast (`#679`).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import type { RouteMiddleware } from '#app'
import type { RouteLocationNormalized } from 'vue-router'

const { navigateTo, toastAdd } = vi.hoisted(() => ({
  navigateTo: vi.fn(),
  toastAdd: vi.fn(),
}))

mockNuxtImport('navigateTo', () => navigateTo)
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))

function checkoutGuard(): RouteMiddleware {
  const middleware = [useRouter().resolve('/checkout').meta.middleware ?? []].flat()
  const guard = middleware.find((entry): entry is RouteMiddleware => typeof entry === 'function')
  if (!guard) throw new Error('Expected inline empty-cart middleware on /checkout')
  return guard
}

beforeEach(() => {
  navigateTo.mockReset()
  toastAdd.mockReset()
  const cartStore = useCartStore()
  cartStore.cart = null
})

describe('empty checkout redirect (#679)', () => {
  it('sends an empty cart to the cart page with the empty-cart toast', () => {
    const to = useRouter().resolve('/checkout') as unknown as RouteLocationNormalized
    const from = useRouter().resolve('/') as unknown as RouteLocationNormalized

    checkoutGuard()(to, from)

    expect(navigateTo).toHaveBeenCalledExactlyOnceWith(useLocalePath()('cart'))
    expect(toastAdd).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ color: 'error' }),
    )
  })

  it('keeps the payment-canceled toast when redirected back with ?canceled=1', () => {
    const to = useRouter().resolve('/checkout?canceled=1') as unknown as RouteLocationNormalized
    const from = useRouter().resolve('/') as unknown as RouteLocationNormalized

    checkoutGuard()(to, from)

    expect(navigateTo).toHaveBeenCalledExactlyOnceWith(useLocalePath()('cart'))
    expect(toastAdd).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ color: 'warning' }),
    )
  })
})
