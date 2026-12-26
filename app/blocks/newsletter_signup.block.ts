import * as z from 'zod'

/** The newsletter sign-up form on a band. */
export default defineBlock({
  type: 'newsletter_signup',
  purpose: 'The newsletter sign-up as a band: a heading, a line of text and an email field with a button, on a muted surface by default or the plain page surface, in a plain or bold look. It signs visitors up to the newsletter it names, or the store\'s default newsletter, and draws nothing when that newsletter cannot take sign-ups. Use it near the foot of a page.',
  version: 3,
  kinds: ['section'],
  feature: 'newsletter',
  schema: z.object({
    heading: builderField.text(200).optional(),
    description: builderField.text(1000).optional(),
    placeholder: builderField.text(100).optional(),
    buttonText: builderField.text(60).optional(),
    surface: builderField.mutedSurface().optional(),
    /** The heading in the theme's accent, as the hero's accent line; left out, in the heading colour. */
    headingColor: z.enum(['accent']).optional(),
    /** `bold`: the heavier look of the home board (bigger, bolder headings, an accent eyebrow, text links). Left out, the look it always had. */
    look: z.enum(['bold']).optional(),
    /** The newsletter (a subscription topic of the store) the form signs visitors up to; left out, the store's default newsletter. */
    topic: builderField.id().optional(),
  }),
  translatable: ['/heading', '/description', '/placeholder', '/buttonText'],
  refs: { '/topic': 'topic' },
  upgrade: {
    1: [{ do: 'rename', at: '/title', to: '/heading' }],
    2: [{ do: 'map', at: '/surface', values: { muted: null } }],
  },
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { title: ['heading'], category: 'store' },
})
