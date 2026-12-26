import * as z from 'zod'

/**
 * A picture beside a text, with bullets and spec cards under it. `emphasis` is
 * a substring of `body` set in the emphasis weight, not markup: an HTML setting
 * would be an injection surface for one bold phrase.
 *
 * The picture and the button are its static parts, elements a merchant can hide
 * but not remove (version 5 moved them into `image` and `button` parts). More
 * buttons stand beside it as children.
 */
export default defineBlock({
  type: 'media_text',
  purpose: 'A picture beside a text with an eyebrow, a heading, a body, bullet points and a button, or a few, the picture on either side or under the text, cropped or whole, and comparison cards under the text. Use it to explain a product, a service or a story with a picture, or with a diagram shown whole.',
  version: 5,
  kinds: ['section'],
  schema: z.object({
    /** `soft`: a wash of the store's primary colour. */
    surface: z.enum(['muted', 'soft']).optional(),
    heading: builderField.text(200).optional(),
    body: builderField.text(5000).optional(),
    eyebrow: builderField.text(100).optional(),
    note: builderField.text(200).optional(),
    emphasis: builderField.text(120).optional(),
    imagePosition: z.enum(['right']).optional(),
    /** Under the text, on every screen, whichever side `imagePosition` names. */
    imageBelow: builderField.boolean().optional(),
    /** `whole`: all of the picture in its own proportions (a diagram, a drawing). Left out, cropped to the section's shape. */
    imageFit: z.enum(['whole']).optional(),
    decor: z.enum(['orbs', 'gradient']).optional(),
    /** `magazine`: large display headings, generous space and dashed rules. Left out, the look it always had. */
    look: z.enum(['magazine']).optional(),
  }),
  translatable: ['/heading', '/body', '/eyebrow', '/note', '/emphasis'],
  static: { image: 'image', primaryButton: 'button' },
  upgrade: {
    1: [{ do: 'rename', at: '/title', to: '/heading' }],
    2: [
      { do: 'map', at: '/surface', values: { default: null } },
      { do: 'map', at: '/imagePosition', values: { left: null } },
      { do: 'map', at: '/decor', values: { none: null } },
    ],
    3: [{ do: 'drop', at: '/imageUrl' }],
    4: [
      { do: 'part', slot: 'image', type: 'image@1', settings: { image: '/image', decorative: '/imageDecorative' } },
      { do: 'part', slot: 'primaryButton', type: 'button@1', settings: { label: '/ctaText', to: '/ctaLink' } },
    ],
  },
  // Ten bullets and specs, two more buttons, and the two parts, which count among its blocks.
  limits: { maxBlocks: 14 },
  children: { allowed: ['bullet', 'spec_card', 'button'], maxDepth: 2 },
  childList: { bullet: 'bullets', spec_card: 'specs', button: 'buttons' },
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: {
    title: ['heading'],
    category: 'content',
    partSettings: {
      image: ['image', 'decorative'],
    },
  },
})
