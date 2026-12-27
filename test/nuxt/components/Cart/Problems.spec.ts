import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import LineProblem from '~/components/Cart/LineProblem.vue'
import Problems from '~/components/Cart/Problems.vue'
import { useCartStore } from '~/stores/cart'
import { makeCart, makeCartItem } from '~~/test/fixtures/cart'
import { inlineCopy } from '~~/test/helpers/inlineCopy'
import { setTenant } from '~~/test/helpers/tenant'

/** What is wrong in a cart: on the line itself, and by name over them all. */
const line = inlineCopy('app/components/Cart/LineProblem.vue')

describe('Cart/LineProblem', () => {
  const mount = (overrides: Parameters<typeof makeCartItem>[0]) =>
    mountSuspended(LineProblem, { route: false, props: { cartItem: makeCartItem(overrides) } })

  it.each([
    ['is not sold any more', { isPurchasable: false, availableQuantity: 0 }, line.not_sold],
    ['is not available now', { availableQuantity: 0 }, line.none_available],
  ])('says that a product %s, and to remove it', async (_problem, overrides, words) => {
    expect((await mount(overrides)).text()).toBe(`${words.title}${words.description}`)
  })

  // Another cart may hold it all, and give it back within minutes.
  it.each([0, 10])('says the same of a product the cart can have none of, with %i in stock, and never that it ran out', async (stock) => {
    expect((await mount({ availableQuantity: 0, product: { stock } })).text())
      .toBe('Δεν είναι διαθέσιμο αυτή τη στιγμήΓια να ολοκληρώσεις τώρα την αγορά σου, αφαίρεσέ το.')
  })

  it('says how many there are of a product the line has more of', async () => {
    const wrapper = await mount({ quantity: 3, availableQuantity: 2 })

    expect(wrapper.text()).toBe(`${line.short.title}Διαθέσιμα: 2. Στο καλάθι σου: 3.`)
  })

  it('draws nothing for a line the checkout takes', async () => {
    expect((await mount({ quantity: 2, availableQuantity: 2, product: { stock: 0 } })).find('*').exists()).toBe(false)
  })
})

describe('Cart/Problems', () => {
  beforeEach(() => setTenant())

  it('names the products under what is wrong with them, one that is not sold beside those not available now', async () => {
    useCartStore().cart = makeCart({ items: [
      { id: 1, product: { id: 1 } },
      { id: 2, product: { id: 2 }, availableQuantity: 0 },
      { id: 3, product: { id: 3 }, isPurchasable: false, availableQuantity: 0 },
      { id: 4, product: { id: 4 }, availableQuantity: 0 },
      { id: 5, quantity: 3, product: { id: 5 }, availableQuantity: 2 },
    ] })

    const wrapper = await mountSuspended(Problems, { route: false })

    expect(wrapper.findAll('li').map(item => item.text())).toEqual([
      'Δεν πωλείται πια: Προϊόν 3',
      'Δεν είναι διαθέσιμα αυτή τη στιγμή: Προϊόν 2, Προϊόν 4',
      'Δεν υπάρχουν τόσα τεμάχια: Προϊόν 5',
    ])
  })
})
