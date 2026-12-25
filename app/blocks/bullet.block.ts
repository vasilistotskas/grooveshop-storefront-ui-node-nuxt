import * as z from 'zod'

/** One bullet point of a text band. */
export default defineBlock({
  type: 'bullet',
  purpose: 'One bullet point inside a media-and-text section: a short line of text with a check mark, or as a row between dashed rules in the magazine look. A title and an icon of its own make it a feature. Add one per point the section should list.',
  version: 1,
  kinds: ['block'],
  schema: z.object({
    title: builderField.text(100).optional(),
    text: builderField.requiredText(300),
    icon: builderField.icon().optional(),
  }),
  translatable: ['/title', '/text'],
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
})
