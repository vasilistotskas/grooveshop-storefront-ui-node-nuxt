import * as z from 'zod'

/**
 * One editorial slide of the hero carousel: artwork, its copy and its
 * destination. The two buttons and the picture are its static parts (version 4
 * moved them into `button` and `image` parts).
 */
export default defineBlock({
  type: 'hero_slide',
  purpose: 'One slide of the hero carousel: a picture, an eyebrow, a heading, a subheading, up to two buttons and an optional product, with a destination. Add one per slide.',
  version: 4,
  kinds: ['block'],
  schema: z.object({
    eyebrow: builderField.text(100).optional(),
    heading: builderField.text(200).optional(),
    subheading: builderField.text(500).optional(),
    // The product its chip shows; a slide whose product is gone is drawn without a chip.
    product: builderField.ref('product', { onMissing: 'empty' }).optional(),
  }),
  translatable: ['/eyebrow', '/heading', '/subheading'],
  static: { primaryButton: 'button', secondaryButton: 'button', image: 'image' },
  upgrade: {
    1: upgradeHeroSlide,
    2: upgradeLeavingOut(['/imageUrl', '/mobileImageUrl', '/alt']),
    3: upgradeIntoParts({
      primaryButton: { type: 'button@1', settings: { label: '/ctaText', to: '/ctaLink' } },
      secondaryButton: { type: 'button@1', settings: { label: '/secondaryCtaText', to: '/secondaryCtaLink' } },
      image: { type: 'image@1', settings: { image: '/image', mobileImage: '/mobileImage', decorative: '/imageDecorative' } },
    }),
  },
  editor: {
    title: ['heading'],
    partSettings: {
      image: ['image', 'mobileImage', 'decorative'],
    },
  },
})
