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
    ['is not sold any more', { product: { active: false } }, line.not_sold],
    ['is sold out', { product: { stock: 0 } }, line.sold_out],
  ])('says that a product %s, and to remove it', async (_problem, overrides, words) => {
    expect((await mount(overrides)).text()).toBe(`${words.title}${words.description}`)
  })

  it('says how many there are of a product the line has more of', async () => {
    const wrapper = await mount({ quantity: 3, product: { stock: 2 } })

    expect(wrapper.text()).toBe(`${line.short.title}Διαθέσιμα: 2. Στο καλάθι σου: 3.`)
  })

  it('draws nothing for a line the checkout takes', async () => {
    expect((await mount({ quantity: 2, product: { stock: 2 } })).find('*').exists()).toBe(false)
  })
})

describe('Cart/Problems', () => {
  beforeEach(() => setTenant())

  it('names the products under what is wrong with them, a switched-off one beside the sold-out ones', async () => {
    useCartStore().cart = makeCart({ items: [
      { id: 1, product: { id: 1 } },
      { id: 2, product: { id: 2, stock: 0 } },
      { id: 3, product: { id: 3, active: false } },
      { id: 4, product: { id: 4, stock: 0 } },
      { id: 5, quantity: 3, product: { id: 5, stock: 2 } },
    ] })

    const wrapper = await mountSuspended(Problems, { route: false })

    expect(wrapper.findAll('li').map(item => item.text())).toEqual([
      'Δεν πωλείται πια: Προϊόν 3',
      'Εξαντλήθηκαν: Προϊόν 2, Προϊόν 4',
      'Δεν υπάρχουν τόσα τεμάχια: Προϊόν 5',
    ])
  })
})
