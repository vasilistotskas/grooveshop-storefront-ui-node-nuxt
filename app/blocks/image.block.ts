import * as z from 'zod'

/**
 * The `image` element: a picture wherever a section has one, with its own
 * phone version, decorative choice and optional link. Its description (alt
 * text) lives on the media asset itself, per language.
 */
export default defineBlock({
  type: 'image',
  purpose: 'A picture with a phone version, a decorative choice and an optional link, the part sections use for their pictures. Its description lives on the media asset.',
  version: 1,
  kinds: ['block'],
  schema: z.object({
    image: builderField.ref('media', { onMissing: 'empty' }).optional(),
    mobileImage: builderField.ref('media', { onMissing: 'empty' }).optional(),
    // An explicit choice: an empty description never means decorative.
    decorative: builderField.boolean().optional(),
    link: builderField.link().optional(),
  }),
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
})
