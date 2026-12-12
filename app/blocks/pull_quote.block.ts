import * as z from 'zod'

/** A stated principle with the reason under it: not a testimonial. */
export default defineBlock({
  type: 'pull_quote',
  purpose: `A stated principle in large type with the reason above it and an attribution, in the ekfyseosfyteias design only; it is not a customer testimonial. Use it to put the store's belief or mission in front of the reader.`,
  version: 1,
  kinds: ['section'],
  designs: ['ekfyseosfyteias'],
  schema: z.object({
    quote: builderField.text(300).optional(),
    text: builderField.text(1000).optional(),
    attribution: builderField.text(120).optional(),
  }),
  translatable: ['/quote', '/text', '/attribution'],
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'content' },
})
