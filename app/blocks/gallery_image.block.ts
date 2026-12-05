import * as z from 'zod'

/** One picture of a gallery, with the text a screen reader and a caption need. */
export default defineBlock({
  type: 'gallery_image',
  version: 1,
  kinds: ['block'],
  schema: z.object({
    image: builderField.ref('media', { onMissing: 'empty' }),
    // An explicit choice: an empty description never means decorative.
    imageDecorative: builderField.boolean().optional(),
    caption: builderField.text(200).optional(),
  }),
  translatable: ['/caption'],
  editor: { title: ['caption'] },
})
