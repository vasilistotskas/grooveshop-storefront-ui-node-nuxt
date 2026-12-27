import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import type { RouteLocationNormalized } from 'vue-router'
import cartWithoutProblems from '~/middleware/cart-without-problems'
import { useCartStore } from '~/stores/cart'
import { makeCart } from '~~/test/fixtures/cart'
import { failWith } from '~~/test/helpers/api'
import { setTenant } from '~~/test/helpers/tenant'

/** The way into the checkout: a cart it would refuse is looked at once more before its shopper is sent back. */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
const { navigateToMock } = vi.hoisted(() => ({ navigateToMock: vi.fn((target: unknown) => target) }))
mockNuxtImport('$api', () => api)
mockNuxtImport('navigateTo', () => navigateToMock)

const HELD = makeCart({ items: [{ id: 1, quantity: 2, availableQuantity: 0, product: { id: 1, stock: 9 } }] })
const FREE = makeCart({ items: [{ id: 1, quantity: 2, availableQuantity: 9, product: { id: 1, stock: 9 } }] })

const at = (path: string) => useRouter().resolve(path) as unknown as RouteLocationNormalized
const enter = () => cartWithoutProblems(at('/checkout'), at('/'))

describe('cart-without-problems middleware', () => {
  beforeEach(() => setTenant())

  it('lets a cart whose units came back in', async () => {
    useCartStore().cart = HELD
    api.routes({ '/api/cart': FREE })

    expect(await enter()).toBeUndefined()
    expect(useCartStore().cart).toEqual(FREE)
  })

  it('sends a cart that is still refused to its page, after one read', async () => {
    useCartStore().cart = HELD
    api.routes({ '/api/cart': HELD })

    expect(await enter()).toBe('/cart')
    expect(api.callsTo('/api/cart')).toHaveLength(1)
  })

  it('sends it there too when the cart cannot be read', async () => {
    useCartStore().cart = HELD
    api.routes({ '/api/cart': failWith(503, {}) })

    expect(await enter()).toBe('/cart')
  })

  it('asks nothing for a cart without problems', async () => {
    useCartStore().cart = FREE
    api.routes({ '/api/cart': HELD })

    expect(await enter()).toBeUndefined()
    expect(api.callsTo('/api/cart')).toEqual([])
  })
})
