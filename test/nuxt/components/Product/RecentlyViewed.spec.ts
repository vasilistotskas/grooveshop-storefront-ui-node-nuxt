import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import RecentlyViewed from '~/components/Product/RecentlyViewed.vue'
import WebsideRecentlyViewed from '~/components/variants/webside/Product/RecentlyViewed.vue'
import type { PricePerUnit } from '~~/shared/openapi/types.gen'
import { makePricePerUnit } from '~~/test/fixtures/product'
import { trees } from '~~/test/helpers/trees'
import { wholesalePricing } from '~~/test/helpers/wholesale'

const state = vi.hoisted(() => ({
  items: [] as { id: number, name: string, slug: string, finalPrice: number | null, mainImagePath: string | null, pricePerUnit?: PricePerUnit | null }[],
  register: vi.fn(),
  wholesale: {} as Record<number, { finalPrice: string, pricePerUnit?: PricePerUnit }>,
}))
mockNuxtImport('useRecentlyViewed', () => () => ({ itemsExcluding: () => computed(() => state.items) }))
mockNuxtImport('useB2BPricing', () => () =>
  wholesalePricing(id => state.wholesale[id], { register: state.register }))

const money = (value: number) => useNuxtApp().$i18n.n(value, 'currency')

const item = (id: number, finalPrice: number | null) => ({
  id,
  name: `Προϊόν ${id}`,
  slug: `proion-${id}`,
  finalPrice,
  mainImagePath: null,
})

/**
 * The visitor's history rail prices each product the way the product card
 * does: the wholesale price of a product that has one replaces retail.
 */
describe('Product/RecentlyViewed', () => {
  beforeEach(() => {
    state.items = [item(1, 124), item(2, 62), item(3, null)]
    state.wholesale = {}
  })

  const mountRail = () => mountSuspended(RecentlyViewed, {
    route: false,
    global: { stubs: { ImgWithFallback: true } },
  })

  it('asks for the wholesale price of every product it shows', async () => {
    await mountRail()

    expect(state.register).toHaveBeenCalledWith([1, 2, 3])
  })

  it('shows the retail price of a product with no wholesale price', async () => {
    const wrapper = await mountRail()
    await vi.waitFor(() => expect(wrapper.text()).toContain(money(124)))

    expect(wrapper.text()).toContain(money(62))
  })

  it('shows the wholesale price in place of retail, above it too: no promotion lowers a wholesale cart', async () => {
    state.wholesale = { 1: { finalPrice: '90.00' }, 2: { finalPrice: '70.00' } }

    const wrapper = await mountRail()
    await vi.waitFor(() => expect(wrapper.text()).toContain(money(90)))

    expect(wrapper.text()).not.toContain(money(124))
    expect(wrapper.text()).toContain(money(70))
    expect(wrapper.text()).not.toContain(money(62))
  })
})

describe.each(trees(RecentlyViewed, WebsideRecentlyViewed))('$tree recently viewed, the price per unit', ({ C }) => {
  const perUnit = async () => {
    const wrapper = await mountSuspended(C, { route: false, global: { stubs: { ImgWithFallback: true } } })
    await vi.waitFor(() => expect(wrapper.text()).toContain('Προϊόν 2'))
    return wrapper.findAll('[data-slot="price-per-unit"] .sr-only').map(said => said.text().replaceAll('\u00A0', ' '))
  }

  beforeEach(() => {
    state.items = [{ ...item(1, 6), pricePerUnit: makePricePerUnit(6) }, item(2, 62)]
    state.wholesale = {}
  })

  it('is the one kept with the price, for a product that has one', async () => {
    expect(await perUnit()).toEqual(['8,00 ευρώ ανά λίτρο'])
  })

  it('follows the price to the wholesale one, and strikes nothing the rail does not show', async () => {
    state.wholesale = { 1: { finalPrice: '3.00', pricePerUnit: makePricePerUnit(3) } }

    expect(await perUnit()).toEqual(['4,00 ευρώ ανά λίτρο'])
  })
})
