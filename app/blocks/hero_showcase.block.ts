import * as z from 'zod'

/**
 * The top of a page that sells and searches at once: a heading (its second
 * line in the accent), a sub-line, the store search, two buttons, a picture
 * with its own phone version and link, and one product to buy on the spot.
 *
 * The two buttons, the picture and the search field are its static parts,
 * elements a merchant can hide but not remove (version 2 moved the buttons
 * into `button` parts; version 3 moved the picture into `image` and the search
 * field into `search`). `extras` is its open slot, an `element_group` the
 * merchant fills with elements (version 4).
 */
export default defineBlock({
  type: 'hero_showcase',
  purpose: 'The top of a page that sells and searches at once: a heading with an accent second line, a sub-line, the store search, two buttons, a picture and one product to buy on the spot. Use it as the first section of a home page that leads with a hero product. Its extras slot takes a few more elements under the buttons, such as a badge, a notice or another button.',
  version: 4,
  kinds: ['section'],
  schema: z.object({
    eyebrow: builderField.text(100).optional(),
    heading: builderField.text(200).optional(),
    headingAccent: builderField.text(200).optional(),
    subheading: builderField.text(500).optional(),
    product: builderField.ref('product', { onMissing: 'empty' }).optional(),
    showAddToCart: builderField.boolean().optional(),
    colorScheme: builderField.colorScheme().optional(),
    /** `bold`: the heavier look of the home board (bigger, bolder headings, an accent eyebrow, text links). Left out, the look it always had. */
    look: z.enum(['bold']).optional(),
  }),
  translatable: ['/eyebrow', '/heading', '/headingAccent', '/subheading'],
  static: { primaryButton: 'button', secondaryButton: 'button', image: 'image', search: 'search', extras: 'element_group' },
  upgrade: {
    1: [
      { do: 'part', slot: 'primaryButton', type: 'button@1', settings: { label: '/ctaText', to: '/ctaLink' } },
      { do: 'part', slot: 'secondaryButton', type: 'button@1', settings: { label: '/secondaryCtaText', to: '/secondaryCtaLink' } },
    ],
    2: [
      { do: 'part', slot: 'image', type: 'image@1', settings: { image: '/image', mobileImage: '/mobileImage', decorative: '/imageDecorative', link: '/imageLink' } },
      { do: 'part', slot: 'search', type: 'search@1', settings: { placeholder: '/searchPlaceholder' }, shownBy: '/showSearch' },
    ],
    3: [{ do: 'part', slot: 'extras', type: 'element_group@1', settings: {} }],
  },
  // A section's preset holds no starter text (the house pattern: only child
  // blocks do, `presets` in the labels). Its static `search` part is created
  // enabled, so a new hero draws a search field on the canvas before the
  // merchant writes a word.
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
  editor: { title: ['heading'], category: 'hero' },
})
