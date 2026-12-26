import * as z from 'zod'

/**
 * The store's categories as a rail or a grid of image tiles: the main ones, or
 * the children of one category. Its "see all" link is its static part, a
 * `button` element; version 4 gave it one, empty, which draws the link it
 * always drew (all products).
 */
export default defineBlock({
  type: 'product_categories',
  purpose: `The store's categories as a rail or a grid of image tiles, either the main ones or the children of one category, with a heading and a see-all button. Use it on a home page to help shoppers browse.`,
  version: 4,
  kinds: ['section'],
  feature: 'catalogue',
  schema: z.object({
    surface: builderField.surface().optional(),
    heading: builderField.text(200).optional(),
    layout: z.enum(['slider']).optional(),
    categories: builderField.query('category', { onEmpty: 'hide' }),
  }),
  translatable: ['/heading'],
  static: { seeAllButton: 'button' },
  upgrade: {
    1: [{ do: 'productCategories', limit: 8 }],
    2: [
      { do: 'map', at: '/surface', values: { default: null } },
      { do: 'map', at: '/layout', values: { tiles: null, grid: null } },
    ],
    3: [{ do: 'part', slot: 'seeAllButton', type: 'button@1', settings: {} }],
  },
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: { categories: { mode: 'roots', limit: 8 } } }],
  editor: { title: ['heading'], category: 'products' },
})
