import * as z from 'zod'

/**
 * The loyalty programme's guest card: its wording only, the numbers come from
 * the programme's settings. Its two buttons, the way in and how it works, are
 * its static parts, `button` elements (version 2 moved their texts and links
 * into them); one left empty says and goes where the programme's own does.
 */
export default defineBlock({
  type: 'loyalty_hero',
  purpose: `The loyalty programme's welcome card for a visitor who is not signed in: eyebrow, title and programme wording with two buttons, one to join and one to learn how it works, the numbers coming from the programme's settings. Use it on the loyalty page.`,
  version: 2,
  kinds: ['section'],
  feature: 'loyalty',
  schema: z.object({
    title: builderField.text(200).optional(),
    surface: builderField.groundSurface().optional(),
    eyebrow: builderField.text(100).optional(),
  }),
  translatable: ['/title', '/eyebrow'],
  static: { primaryButton: 'button', secondaryButton: 'button' },
  upgrade: {
    1: [
      { do: 'part', slot: 'primaryButton', type: 'button@1', settings: { label: '/ctaText', to: '/ctaLink' } },
      { do: 'part', slot: 'secondaryButton', type: 'button@1', settings: { label: '/secondaryCtaText', to: '/secondaryCtaLink' } },
    ],
  },
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { title: ['title'], category: 'hero' },
})
