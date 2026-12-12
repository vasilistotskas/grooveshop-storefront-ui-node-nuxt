import * as z from 'zod'

/** One partner of a strip: a name and where it links. */
export default defineBlock({
  type: 'partner',
  purpose: 'One partner of a partner strip: its name, which links to its site when a link is set. Add one per partner.',
  version: 1,
  kinds: ['block'],
  designs: ['ekfyseosfyteias'],
  schema: z.object({
    name: builderField.requiredText(60),
    href: builderField.link().optional(),
  }),
  // A name is what the store writes in each language (a brand in Greek letters, a person as the language spells them).
  translatable: ['/name'],
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { title: ['name'] },
})
