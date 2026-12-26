import * as z from 'zod'

/**
 * A grid of what the store offers, with a closing card for the shopper who did
 * not find theirs. Its link to the full list and the closing card's button are
 * its static parts, `button` elements (version 3 moved their texts and links
 * into them).
 */
export default defineBlock({
  type: 'features_grid',
  purpose: 'A grid of cards that say what the store offers (an icon in each, or a seal holding the first letter of its title or its number, and where wanted a picture, a link and a few elements), in even rows or in columns of uneven height, with an optional eyebrow, heading and text, a link to the full list and an optional closing card with its own button for the shopper who did not find theirs. Use it to list services, benefits or places to go on a home or landing page.',
  version: 3,
  kinds: ['section'],
  schema: z.object({
    /** `primary`: a tint of the store's primary colour. */
    surface: z.enum(['muted', 'primary']).optional(),
    eyebrow: builderField.text(100).optional(),
    heading: builderField.text(200).optional(),
    body: builderField.text(600).optional(),
    columns: builderField.integer(1, 4).optional(),
    /** `uneven`: each card as tall as what it holds, packed in columns read top to bottom. Left out, rows of cards of one height. */
    layout: z.enum(['uneven']).optional(),
    decor: z.enum(['gradient_tiles', 'framed']).optional(),
    /** A seal in place of each icon, with the first letter of the title or the number of the cell. */
    marker: z.enum(FEATURE_MARKERS).optional(),
    /** `row`: on a phone the cells run in a row to swipe, for a list that links to its full page. Left out, one under the other. */
    phoneLayout: z.enum(['row']).optional(),
    /** `magazine`: large display headings, generous space and rounded cards. Left out, the look it always had. */
    look: z.enum(['magazine']).optional(),
    prompt: z.object({
      title: builderField.requiredText(100),
      text: builderField.text(300).optional(),
    }).optional(),
  }),
  upgrade: {
    1: [
      { do: 'map', at: '/surface', values: { default: null } },
      { do: 'map', at: '/decor', values: { none: null } },
    ],
    2: [
      { do: 'part', slot: 'seeAllButton', type: 'button@1', settings: { label: '/ctaText', to: '/ctaLink' } },
      { do: 'part', slot: 'promptButton', type: 'button@1', settings: { label: '/prompt/ctaText', to: '/prompt/ctaLink' } },
    ],
  },
  translatable: ['/eyebrow', '/heading', '/body', '/prompt/title', '/prompt/text'],
  static: { seeAllButton: 'button', promptButton: 'button' },
  // Twelve cards and the two parts, which count among its blocks.
  limits: { maxBlocks: 14 },
  children: { allowed: ['feature_item'], maxDepth: 2 },
  childList: { feature_item: 'items' },
  presets: [{ id: BUILDER_DEFAULT_PRESET, blocks: Array.from({ length: 3 }, () => ({ type: 'feature_item' })) }],
  editor: {
    title: ['heading'],
    category: 'content',
  },
})
