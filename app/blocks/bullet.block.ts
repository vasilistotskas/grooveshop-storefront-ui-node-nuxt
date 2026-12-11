import * as z from 'zod'

/** One bullet point of a text band. */
export default defineBlock({
  type: 'bullet',
  purpose: 'One bullet point, a short line of text with a check mark, inside a media-and-text section. Add one per point the section should list.',
  version: 1,
  kinds: ['block'],
  schema: z.object({
    text: builderField.requiredText(300),
  }),
  translatable: ['/text'],
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
})
