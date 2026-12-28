import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import PointsEarned from '~/components/Checkout/PointsEarned.vue'
import WebsidePointsEarned from '~/components/variants/webside/Checkout/PointsEarned.vue'
import { makeCart } from '~~/test/fixtures/cart'
import { makeProductPoints } from '~~/test/fixtures/loyalty'
import type { CartItemOverrides } from '~~/test/fixtures/cart'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { trees } from '~~/test/helpers/trees'

/**
 * "Θα κερδίσεις N πόντους" beside the checkout total: the points the
 * cart earns, summed from ONE `/api/loyalty/product/points` request for
 * the cart's distinct products. It must never promise a reward the backend will
 * not grant — a guest, a store without the loyalty feature, and a
 * wholesale cart outside the programme all get nothing, and fetch
 * nothing.
 *
 * `$api` and `useRequestApi` (the cart's points) and `$fetch` share
 * one `createApiMock`; the cart is the real
 * Pinia store. The two trees share the logic; the default prints a line
 * ("Θα κερδίσεις 24 πόντους"), the webside copy a "+24" badge.
 */

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useRequestApi', () => () => api)

// The bootstrap plugin chain calls useUserSession too, so the mock
// carries its whole surface.
const session = await vi.hoisted(async () => {
  const { computed, ref } = await import('vue')
  const user = ref<unknown>({ id: 1 })
  // As nuxt-auth-utils: signed in is having a user.
  return { loggedIn: computed(() => Boolean(user.value)), user, session: ref({}), ready: ref(true) }
})
mockNuxtImport('useUserSession', () => () => ({
  ...session,
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))

const loyalty = vi.hoisted(() => ({ points: {} as Record<number, number | Error> }))

function lines(...items: CartItemOverrides[]) {
  useCartStore().cart = makeCart({ items })
}

describe.each(trees(PointsEarned, WebsidePointsEarned))('$tree Checkout/PointsEarned', ({ tree, C }) => {
  beforeEach(async () => {
    clearNuxtData()
    loyalty.points = { 3: 12, 4: 5 }
    setTenant({ loyaltyEnabled: true })
    setTenantFeatures({ loyalty: true })
    api.routes({
      // app/plugins/setup.ts watches the session: a sign-in re-reads the
      // cart, a sign-out clears it. Answer with the cart the test set, so
      // those reactions never swap it for an empty one.
      '/api/cart': () => useCartStore().cart,
      // Django answers the products it knows; one failure fails the request.
      '/api/loyalty/product/points': (_url: string, options: { query: { productIds: string } }) =>
        options.query.productIds.split(',').map(Number).flatMap((productId) => {
          const points = loyalty.points[productId]
          if (points instanceof Error) throw points
          return points === undefined ? [] : [makeProductPoints({ productId, potentialPoints: points })]
        }),
    })
    session.user.value = { id: 1 }
    await flushPromises()
    lines({ id: 1, quantity: 2, product: { id: 3 } })
  })

  async function mount() {
    const wrapper = await mountSuspended(C, { route: false })
    await flushPromises()
    return wrapper
  }

  /** The product ids each points request asked for, in order. */
  const pointRequests = () => api.callsTo('/api/loyalty/product/*').map(call => call.options.query.productIds.split(',').map(Number))
  /** The points promised, read off the line (default) or the badge (webside). */
  const promised = (wrapper: VueWrapper) => {
    const text = tree === 'default' ? wrapper.get('p').text() : wrapper.get('[data-slot="base"]').text()
    return Number(text.replace(/\D/g, ''))
  }

  it('promises the points of every line, times its quantity', async () => {
    const wrapper = await mount()

    expect(pointRequests()).toEqual([[3]])
    expect(wrapper.text()).toContain('Θα κερδίσεις 24 πόντους')
    expect(promised(wrapper)).toBe(24)
  })

  it('asks once per product however many lines carry it', async () => {
    lines({ id: 1, quantity: 1, product: { id: 3 } }, { id: 2, quantity: 2, product: { id: 3 } })
    const wrapper = await mount()

    expect(pointRequests()).toEqual([[3]])
    expect(promised(wrapper)).toBe(36)
  })

  it('asks for every product of the cart in one request', async () => {
    lines(
      { id: 1, quantity: 2, product: { id: 4 } },
      { id: 2, quantity: 1, product: { id: 3 } },
      { id: 3, quantity: 1, product: { id: 5 } },
    )
    const wrapper = await mount()

    expect(pointRequests()).toEqual([[4, 3, 5]])
    expect(promised(wrapper)).toBe(22)
  })

  it('counts a product Django left out as zero and still shows the rest', async () => {
    lines({ id: 1, quantity: 2, product: { id: 9 } }, { id: 2, quantity: 1, product: { id: 4 } })
    const wrapper = await mount()

    expect(promised(wrapper)).toBe(5)
  })

  it('promises nothing when the points could not be read', async () => {
    loyalty.points = { 3: new Error('boom'), 4: 5 }
    lines({ id: 1, quantity: 2, product: { id: 3 } }, { id: 2, quantity: 1, product: { id: 4 } })
    const wrapper = await mount()

    expect(pointRequests()).toHaveLength(1)
    expect(wrapper.text()).not.toContain('πόντους')
  })

  it('promises nothing when the cart earns no points', async () => {
    loyalty.points = {}
    const wrapper = await mount()

    expect(wrapper.text()).not.toContain('πόντους')
  })

  it('asks for the points of a product added after the step rendered', async () => {
    const wrapper = await mount()

    lines({ id: 1, quantity: 2, product: { id: 3 } }, { id: 2, quantity: 1, product: { id: 4 } })
    await flushPromises()

    // The whole cart is re-asked, the new product included.
    expect(pointRequests()).toEqual([[3], [3, 4]])
    expect(promised(wrapper)).toBe(29)
  })

  it('asks again when the cart holds a different product in the same quantity', async () => {
    const wrapper = await mount()

    lines({ id: 1, quantity: 2, product: { id: 4 } })
    await flushPromises()

    expect(pointRequests().at(-1)).toEqual([4])
    expect(promised(wrapper)).toBe(10)
  })

  it('re-counts when a line\'s quantity changes, without asking again', async () => {
    const wrapper = await mount()

    lines({ id: 1, quantity: 3, product: { id: 3 } })
    await flushPromises()

    expect(promised(wrapper)).toBe(36)
    expect(pointRequests()).toEqual([[3]])
  })

  function storeWithoutLoyalty() {
    setTenant({ loyaltyEnabled: false })
    setTenantFeatures({ loyalty: false })
  }

  describe('never promises, or fetches, a reward the backend will not grant', () => {
    it.each([
      ['a guest', () => { session.user.value = null }],
      ['a store without loyalty', storeWithoutLoyalty],
    ])('for %s', async (_case, arrange) => {
      arrange()
      // A sign-out empties the cart (app/plugins/setup.ts); put the line
      // back so only the gate under test can stop the request.
      await flushPromises()
      lines({ id: 1, quantity: 2, product: { id: 3 } })
      const wrapper = await mount()

      expect(pointRequests()).toEqual([])
      expect(wrapper.text()).not.toContain('πόντους')
    })

    it('for a wholesale cart outside the programme', async () => {
      useCartStore().cart = makeCart({
        items: [{ quantity: 2, product: { id: 3 } }],
        b2bPricing: { applied: true, groupName: 'Wholesale', allowPromotions: false, allowLoyalty: false },
      })
      const wrapper = await mount()

      expect(pointRequests()).toEqual([])
      expect(wrapper.text()).not.toContain('πόντους')
    })
  })

  it.each([
    ['the merchant lets wholesale carts earn', { applied: true, groupName: 'Wholesale', allowPromotions: false, allowLoyalty: true }],
    ['the wholesale block never applied', { applied: false, allowLoyalty: false }],
  ])('promises points again when %s', async (_case, b2bPricing) => {
    useCartStore().cart = makeCart({ items: [{ quantity: 2, product: { id: 3 } }], b2bPricing })
    const wrapper = await mount()

    expect(promised(wrapper)).toBe(24)
  })
})
