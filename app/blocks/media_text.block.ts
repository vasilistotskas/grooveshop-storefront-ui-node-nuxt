import * as z from 'zod'

/**
 * A picture beside a text, with bullets and spec cards under it. `emphasis` is
 * a substring of `body` set in the emphasis weight, not markup: an HTML setting
 * would be an injection surface for one bold phrase.
 *
 * The picture and the button are its static parts, elements a merchant can hide
 * but not remove (version 5 moved them into `image` and `button` parts).
 */
export default defineBlock({
  type: 'media_text',
  purpose: 'A picture beside a text with an eyebrow, a heading, a body, a button and bullet points, the picture on either side, and in the default and webside designs comparison cards under the text (ekfyseosfyteias draws none). Use it to explain a product, a service or a story with a picture.',
  version: 5,
  kinds: ['section'],
  schema: z.object({
    surface: builderField.surface().optional(),
    heading: builderField.text(200).optional(),
    body: builderField.text(5000).optional(),
    eyebrow: builderField.text(100).optional(),
    note: builderField.text(200).optional(),
    emphasis: builderField.text(120).optional(),
    imagePosition: z.enum(['right']).optional(),
    decor: z.enum(['orbs', 'gradient']).optional(),
  }),
  translatable: ['/heading', '/body', '/eyebrow', '/note', '/emphasis'],
  static: { image: 'image', primaryButton: 'button' },
  upgrade: {
    1: upgradeTitleIntoHeading,
    2: upgradeLeavingOutDefaults({ '/surface': 'default', '/imagePosition': 'left', '/decor': 'none' }),
    3: upgradeLeavingOut(['/imageUrl']),
    4: upgradeIntoParts({
      image: { type: 'image@1', settings: { image: '/image', decorative: '/imageDecorative' } },
      primaryButton: { type: 'button@1', settings: { label: '/ctaText', to: '/ctaLink' } },
    }),
  },
  // Ten bullets and specs, and the two parts, which count among its blocks.
  limits: { maxBlocks: 12 },
  children: { allowed: ['bullet', 'spec_card'], maxDepth: 2 },
  childList: { bullet: 'bullets', spec_card: 'specs' },
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: {
    title: ['heading'],
    category: 'content',
    designSettings: {
      ekfyseosfyteias: ['surface', 'heading', 'body', 'eyebrow', 'note', 'emphasis', 'imagePosition', 'image', 'primaryButton'],
    },
    partSettings: {
      image: ['image', 'decorative'],
    },
  },
})
