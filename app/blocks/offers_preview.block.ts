import * as z from 'zod'

/**
 * Live promotions on a page that is not the offers page; draws nothing between
 * campaigns. Its "see all" link is its static part, a `button` element
 * (version 5 moved its text and link into it).
 */
export default defineBlock({
  type: 'offers_preview',
  purpose: `A band of the store's live promotions with an eyebrow, a heading and a see-all button, drawing nothing between campaigns. Use it on a page other than the offers page to tease current deals.`,
  version: 5,
  kinds: ['section'],
  feature: 'promotions',
  schema: z.object({
    surface: builderField.inkSurface().optional(),
    eyebrow: builderField.text(100).optional(),
    heading: builderField.text(200).optional(),
    subheading: builderField.text(500).optional(),
    offers: builderField.query('promotion', { onEmpty: 'hide', maxLimit: 6 }),
  }),
  translatable: ['/eyebrow', '/heading', '/subheading'],
  static: { seeAllButton: 'button' },
  upgrade: {
    1: [
      { do: 'rename', at: '/limit', to: '/offers/limit' },
      { do: 'set', at: '/offers/limit', value: 3 },
    ],
    2: [{ do: 'rename', at: '/title', to: '/heading' }],
    3: [{ do: 'map', at: '/surface', values: { ink: null } }],
    4: [{ do: 'part', slot: 'seeAllButton', type: 'button@1', settings: { label: '/ctaText', to: '/ctaLink' } }],
  },
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: { offers: { limit: 3 } } }],
  editor: { title: ['heading'], category: 'products' },
})
