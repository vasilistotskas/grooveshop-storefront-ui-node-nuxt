import * as z from 'zod'

/** One label and value of a spec card. */
export default defineBlock({
  type: 'spec_row',
  purpose: 'One label and value line of a spec card. Add one per specification.',
  version: 1,
  kinds: ['block'],
  schema: z.object({
    label: builderField.requiredText(40),
    value: builderField.requiredText(80),
  }),
  translatable: ['/label', '/value'],
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { title: ['label'] },
})
