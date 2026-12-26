import * as z from 'zod'

/**
 * A grid of products. Its "see all" link is its static part, a `button`
 * element (version 5 moved its text and link into it).
 */
export default defineBlock({
  type: 'products_grid',
  purpose: `A grid of products, hand-picked in the merchant's order or chosen by a rule such as newest, most viewed or top rated, with an optional eyebrow, a category tile, a see-all button and a phone limit. Use it to show a set of products on a home or landing page.`,
  version: 5,
  kinds: ['section'],
  feature: 'catalogue',
  schema: z.object({
    // A grid listed up to 48 until a list was limited to what a page is meant to carry (24).
    ...builderField.productRail(24),
    /** The small line above the heading. */
    eyebrow: builderField.text(100).optional(),
    /** How many of the products a phone shows, the first ones; left out, all of them. */
    phoneLimit: builderField.integer(1, 24).optional(),
    /** The categories a last tile of the grid lists, on a desk; left out, no tile. */
    categoryTile: builderField.query('category', { onEmpty: 'empty', maxLimit: 12 }).optional(),
    /** The category tile's small line above its heading; left out, the tile's own. */
    categoryTileEyebrow: builderField.text(100).optional(),
    /** The category tile's heading; left out, the tile's own. */
    categoryTileTitle: builderField.text(200).optional(),
    /** The text of the category tile's link to the whole shop; left out, the tile's own. */
    categoryTileLinkLabel: builderField.text(100).optional(),
    /** `bold`: the heavier look of the home board (bigger, bolder headings, an accent eyebrow, text links). Left out, the look it always had. */
    look: z.enum(['bold']).optional(),
  }),
  translatable: ['/eyebrow', '/heading', '/subheading', '/categoryTileEyebrow', '/categoryTileTitle', '/categoryTileLinkLabel'],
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
