import * as z from 'zod'

/** One editorial slide of the hero carousel: artwork, its copy and its destination. */
export default defineBlock({
  type: 'hero_slide',
  version: 3,
  kinds: ['block'],
  schema: z.object({
    image: builderField.ref('media', { onMissing: 'empty' }),
    mobileImage: builderField.ref('media', { onMissing: 'empty' }).optional(),
    // An explicit choice: an empty description never means decorative.
    imageDecorative: builderField.boolean().optional(),
    eyebrow: builderField.text(100).optional(),
    heading: builderField.text(200).optional(),
    subheading: builderField.text(500).optional(),
    ctaText: builderField.text(100).optional(),
    ctaLink: builderField.link().optional(),
    secondaryCtaText: builderField.text(100).optional(),
    secondaryCtaLink: builderField.link().optional(),
    // The product its chip shows; a slide whose product is gone is drawn without a chip.
    product: builderField.ref('product', { onMissing: 'empty' }).optional(),
  }),
  translatable: ['/eyebrow', '/heading', '/subheading', '/ctaText', '/secondaryCtaText'],
  upgrade: { 1: upgradeHeroSlide, 2: upgradeLeavingOut(['/imageUrl', '/mobileImageUrl', '/alt']) },
  editor: { title: ['heading'] },
})
