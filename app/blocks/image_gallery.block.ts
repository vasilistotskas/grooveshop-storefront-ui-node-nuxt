import * as z from 'zod'

/** A gallery of pictures in two to four columns. */
export default defineBlock({
  type: 'image_gallery',
  purpose: 'A gallery of pictures in two to four columns with an optional title. Use it to show a store, a project or a product range in photographs.',
  version: 2,
  kinds: ['section'],
  schema: z.object({
    title: builderField.text(200).optional(),
    /** `soft`: a wash of the store's primary colour. */
    surface: z.enum(['muted', 'soft']).optional(),
    columns: builderField.integer(2, 4).optional(),
    /** `magazine`: large display headings, generous space and rounded pictures, one across on a phone. Left out, the look it always had. */
    look: z.enum(['magazine']).optional(),
  }),
  upgrade: {
    1: [{ do: 'map', at: '/surface', values: { default: null } }],
  },
  translatable: ['/title'],
  limits: { maxBlocks: 24 },
  children: { allowed: ['gallery_image'], maxDepth: 1 },
  childList: { gallery_image: 'items' },
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { title: ['title'], category: 'content' },
})
