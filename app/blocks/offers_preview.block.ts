import * as z from 'zod'

/**
 * Live promotions on a page that is not the offers page; draws nothing between
 * campaigns. Its "see all" link is its static part, a `button` element
 * (version 5 moved its text and link into it).
 */
export default defineBlock({
  type: 'offers_preview',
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
  upgrade: { 1: upgradeOffers(3), 2: upgradeTitleIntoHeading, 3: upgradeLeavingOutDefaults({ '/surface': 'ink' }), 4: upgradeIntoParts({ seeAllButton: { type: 'button@1', settings: { label: '/ctaText', to: '/ctaLink' } } }) },
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: { offers: { limit: 3 } } }],
  editor: { title: ['heading'], category: 'products' },
})
