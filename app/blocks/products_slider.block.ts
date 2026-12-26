import * as z from 'zod'

/**
 * A swipeable rail of products. Its "see all" link is its static part, a
 * `button` element (version 5 moved its text and link into it).
 */
export default defineBlock({
  type: 'products_slider',
  purpose: `A swipeable rail of products, hand-picked in the merchant's order or chosen by a rule, with a see-all button. Use it for a compact row of products on a home or landing page.`,
  version: 5,
  kinds: ['section'],
  feature: 'catalogue',
  schema: z.object({
    ...builderField.productRail(24),
  }),
  translatable: ['/heading', '/subheading'],
  static: { seeAllButton: 'button' },
  upgrade: {
    1: [{ do: 'productRail', ordering: 'newest', limit: 8, most: 24 }],
    2: [{ do: 'rename', at: '/title', to: '/heading' }],
    3: [
      { do: 'map', at: '/surface', values: { default: null } },
      { do: 'map', at: '/products/stock', values: { any: null } },
    ],
    4: [{ do: 'part', slot: 'seeAllButton', type: 'button@1', settings: { label: '/ctaText', to: '/ctaLink' } }],
  },
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: { products: { mode: 'filter', ordering: 'newest', limit: 8 } } }],
  editor: { title: ['heading'], category: 'products' },
})
