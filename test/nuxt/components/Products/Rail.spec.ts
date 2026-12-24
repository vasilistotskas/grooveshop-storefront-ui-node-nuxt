import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ProductsRail from '~/components/Products/Rail.vue'
import { makeProductCard } from '~~/test/fixtures/product'
import { setTenant } from '~~/test/helpers/tenant'

/** Stands in for a design's product card: shows whose it is, what it was given and the element it was told to be. */
const cardOf = vi.hoisted(() => async (design: string) => {
  const { defineComponent, h } = await import('vue')
  return {
    __esModule: true,
    default: defineComponent({
      props: { product: { type: Object, required: true }, as: { type: String, default: 'li' }, showAddToCartButton: Boolean },
      setup: props => () => h(props.as, {
        'data-design': design,
        'data-card': (props.product as { id: number }).id,
        'data-add-to-cart': String(props.showAddToCartButton),
      }),
    }),
  }
})
vi.mock('~/components/Product/Card.vue', () => cardOf('default'))
vi.mock('~/components/variants/webside/Product/Card.vue', () => cardOf('webside'))

const items = [makeProductCard({ id: 7 }), makeProductCard({ id: 8 })]

const mountRail = async (props: Record<string, unknown> = {}) => {
  const wrapper = await mountSuspended(ProductsRail, { route: false, props: { products: items, ...props } })
  await vi.waitFor(() => expect(wrapper.findAll('[data-card]')).toHaveLength(2), { timeout: 4000 })
  return wrapper
}

/** The rail's own slides, as the carousel's viewport holds them. */
const slides = (wrapper: Awaited<ReturnType<typeof mountRail>>) => wrapper.findAll('[data-slot="item"]')

describe('Products/Rail', () => {
  beforeEach(() => {
    setTenant()
  })

  it.each(['default', 'webside'])('draws the card of %s on each slide, filling it, as a div, since a slide is no list', async (schemaName) => {
    setTenant({ schemaName })
    const wrapper = await mountRail()

    expect(slides(wrapper)).toHaveLength(2)
    expect(wrapper.findAll('[data-card]').map(card => [card.element.tagName, card.attributes('data-card'), card.attributes('data-design'), card.classes()]))
      .toEqual([['DIV', '7', schemaName, ['h-full']], ['DIV', '8', schemaName, ['h-full']]])
  })

  it('passes the add-to-cart choice to the card', async () => {
    const wrapper = await mountRail({ showAddToCart: false })

    expect(wrapper.findAll('[data-add-to-cart]').map(card => card.attributes('data-add-to-cart'))).toEqual(['false', 'false'])
  })

  // The class is the contract: happy-dom lays nothing out. The theme's -ms-4 on
  // the container, which the rail's px-2 items do not answer, pulled the first
  // card 16px left of the band's heading and the viewport cut off 8px of it.
  it('leaves the first card where the band\'s heading starts, uncut', async () => {
    const wrapper = await mountRail()
    const container = wrapper.find('[data-slot="container"]')

    expect(container.classes()).toContain('ms-0')
    expect(container.classes()).not.toContain('-ms-4')
  })

  // The classes are the contract here too: a design's card grows on hover
  // inside a viewport that clips, and fills a slide as tall as its neighbour's.
  it('gives a card room to grow, and lines the cards up', async () => {
    const wrapper = await mountRail()

    expect(wrapper.find('[data-slot="viewport"]').classes()).toEqual(expect.arrayContaining(['-my-3', 'py-3']))
    expect(wrapper.find('[data-slot="container"]').classes()).toContain('items-stretch')
  })
})
