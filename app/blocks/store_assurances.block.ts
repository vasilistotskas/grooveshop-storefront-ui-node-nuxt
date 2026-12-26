import * as z from 'zod'

/**
 * The store's shopping promises (delivery, free shipping, returns, ways to
 * pay), read from the data the store already publishes, never typed in. A
 * browse-only store promises no delivery, so it needs the cart.
 */
export default defineBlock({
  type: 'store_assurances',
  purpose: `The store's shopping promises, delivery, free shipping, returns and ways to pay, read from the store's own data, never typed in, as a band or, with the card layout, one raised card over the band above it. Use it near a hero or the cart to reassure; a browse-only store has no delivery to promise, so it draws nothing there.`,
  version: 2,
  kinds: ['section'],
  feature: 'cart',
  schema: z.object({
    surface: builderField.surface().optional(),
    heading: builderField.text(200).optional(),
    /**
     * `card`: the promises on one raised card that rises over the bottom
     * edge of the band above it on a desk, and as a two-by-two grid of small
     * cards on a phone. Left out, a band of its own.
     */
    layout: z.enum(['card']).optional(),
  }),
  upgrade: {
    1: [{ do: 'map', at: '/surface', values: { default: null } }],
  },
  translatable: ['/heading'],
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { title: ['heading'], category: 'trust' },
})
