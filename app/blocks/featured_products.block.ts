import * as z from 'zod'

/**
 * A rail of products, ordered by default by what is looked at most. Its "see
 * all" link is its static part, a `button` element (version 5 moved its text
 * and link into it).
 */
export default defineBlock({
  type: 'featured_products',
  purpose: 'A rail of products, by default those looked at most, with a see-all button. Use it on a home page to put what shoppers look at most up front.',
  version: 5,
  kinds: ['section'],
  feature: 'catalogue',
  schema: z.object({
    ...builderField.productRail(24),
  }),
  translatable: ['/heading', '/subheading'],
  static: { seeAllButton: 'button' },
  upgrade: {
    1: [{ do: 'productRail', ordering: 'featured', limit: 8, most: 24 }],
    2: [{ do: 'rename', at: '/title', to: '/heading' }],
    3: [
      { do: 'map', at: '/surface', values: { default: null } },
      { do: 'map', at: '/products/stock', values: { any: null } },
    ],
    4: [{ do: 'part', slot: 'seeAllButton', type: 'button@1', settings: { label: '/ctaText', to: '/ctaLink' } }],
  },
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: { products: { mode: 'filter', ordering: 'mostViewed', limit: 8 } } }],
  editor: { title: ['heading'], category: 'products' },
})
