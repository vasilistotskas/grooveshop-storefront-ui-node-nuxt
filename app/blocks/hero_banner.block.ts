import * as z from 'zod'

/** The most a subheading holds in every layout but `split`, which alone keeps its paragraphs: over a photograph, or in large type, a longer one runs together. */
const SUBHEADING_MAX = 500

/**
 * The top of a page: one picture, one promise, one ask, with an optional proof row.
 *
 * The two buttons and the picture are its static parts, elements a merchant can
 * hide but not remove (version 5 moved the buttons into `button` parts and the
 * picture into an `image` part).
 */
export default defineBlock({
  type: 'hero_banner',
  purpose: `The top of a page: a large picture with an eyebrow, a heading, a subheading, up to two buttons and an optional proof row of figures, left or centre aligned on a light or dark theme; or the whole picture beside the copy, on either side; or the picture in a dashed ring beside the copy, the copy on a card over the picture's lower edge, or large type alone. Use it as the first section of a home or landing page, or, with the picture beside it, of a page that opens with a few paragraphs.`,
  version: 5,
  kinds: ['section'],
  schema: z.object({
    heading: builderField.text(200).optional(),
    /** A few paragraphs in the `split` layout, which keeps its line breaks; `SUBHEADING_MAX` in the others. */
    subheading: builderField.text(1500).optional(),
    eyebrow: builderField.text(100).optional(),
    overlayOpacity: builderField.number(0, 1).optional(),
    decor: z.enum(['orbs', 'gradient']).optional(),
    align: z.enum(['left']).optional(),
    theme: z.enum(['light', 'dark']).optional(),
    /**
     * `split`: the whole picture beside the copy, on the page's own ground;
     * `ring`: the picture in a dashed ring beside the copy, on a tint of the
     * store's primary colour; `card`: the copy on a card over the picture's
     * lower edge; `type`: the copy alone. Left out, the copy over the picture.
     */
    layout: z.enum(['split', 'ring', 'card', 'type']).optional(),
    /** The side of the `split` layout's picture where there is room for two; under the copy on a phone. Left out, on the right. */
    imagePosition: z.enum(['left']).optional(),
    /** One letter drawn huge and faint behind the copy of the `ring` layout. */
    backdropLetter: builderField.text(2).optional(),
  })
    .superRefine(({ layout, subheading }, context) => {
      if (layout !== 'split' && subheading !== undefined && subheading.length > SUBHEADING_MAX) {
        context.addIssue({ code: 'too_big', origin: 'string', maximum: SUBHEADING_MAX, inclusive: true, input: subheading, path: ['subheading'] })
      }
    })
    // The rule is stated in the catalogue too, so Django refuses it on save, in every language.
    .meta({
      if: { properties: { layout: { const: 'split' } }, required: ['layout'] },
      else: { properties: { subheading: { maxLength: SUBHEADING_MAX } } },
    }),
  translatable: ['/heading', '/subheading', '/eyebrow'],
  static: { primaryButton: 'button', secondaryButton: 'button', image: 'image' },
  upgrade: {
    1: [{ do: 'rename', at: '/title', to: '/heading' }],
    2: [
      { do: 'map', at: '/decor', values: { none: null } },
      { do: 'map', at: '/align', values: { center: null } },
      { do: 'map', at: '/theme', values: { auto: null } },
    ],
    3: [
      { do: 'drop', at: '/imageUrl' },
      { do: 'drop', at: '/mobileImageUrl' },
      { do: 'drop', at: '/imageAlt' },
    ],
    4: [
      { do: 'part', slot: 'primaryButton', type: 'button@1', settings: { label: '/ctaText', to: '/ctaLink' } },
      { do: 'part', slot: 'secondaryButton', type: 'button@1', settings: { label: '/secondaryCtaText', to: '/secondaryCtaLink' } },
      { do: 'part', slot: 'image', type: 'image@1', settings: { image: '/image', mobileImage: '/mobileImage', decorative: '/imageDecorative' } },
    ],
  },
  // Four stats and the three parts, which count among its blocks.
  limits: { maxBlocks: 7 },
  children: { allowed: ['stat'], maxDepth: 1 },
  childList: { stat: 'stats' },
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: {
    title: ['heading'],
    category: 'hero',
    partSettings: {
      image: ['image', 'mobileImage', 'decorative'],
    },
  },
})
