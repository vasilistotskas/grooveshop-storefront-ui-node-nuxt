import * as z from 'zod'

/**
 * A grid of what the store offers, with a closing card for the shopper who did
 * not find theirs. Its link to the full list and the closing card's button are
 * its static parts, `button` elements (version 3 moved their texts and links
 * into them).
 */
export default defineBlock({
  type: 'features_grid',
  purpose: 'A grid of cells that say what the store offers (an icon in each, a seal in ekfyseosfyteias), with an optional heading and text, a link to the full list and an optional closing card with its own button for the shopper who did not find theirs. Use it to list services or benefits on a home or landing page.',
  version: 3,
  kinds: ['section'],
  schema: z.object({
    surface: builderField.surface().optional(),
    heading: builderField.text(200).optional(),
    body: builderField.text(600).optional(),
    columns: builderField.integer(1, 4).optional(),
    decor: z.enum(['gradient_tiles', 'framed']).optional(),
    prompt: z.object({
      title: builderField.requiredText(100),
      text: builderField.text(300).optional(),
    }).optional(),
  }),
  upgrade: {
    1: upgradeLeavingOutDefaults({ '/surface': 'default', '/decor': 'none' }),
    2: upgradeIntoParts({
      seeAllButton: { type: 'button@1', settings: { label: '/ctaText', to: '/ctaLink' } },
      promptButton: { type: 'button@1', settings: { label: '/prompt/ctaText', to: '/prompt/ctaLink' } },
    }),
  },
  translatable: ['/heading', '/body', '/prompt/title', '/prompt/text'],
  static: { seeAllButton: 'button', promptButton: 'button' },
  // Twelve cards and the two parts, which count among its blocks.
  limits: { maxBlocks: 14 },
  children: { allowed: ['feature_item'], maxDepth: 1 },
  childList: { feature_item: 'items' },
  presets: [{ id: BUILDER_DEFAULT_PRESET, blocks: Array.from({ length: 3 }, () => ({ type: 'feature_item' })) }],
  editor: {
    title: ['heading'],
    category: 'content',
    designSettings: {
      ekfyseosfyteias: ['heading', 'body', 'decor', 'prompt', 'seeAllButton', 'promptButton'],
    },
  },
})
