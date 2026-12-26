import * as z from 'zod'
import { ELEMENT_TYPES } from '~~/shared/builder/nuxt-ui/blocks'

/**
 * A band of elements a merchant composes: they stand in the order given, small
 * ones (a button, a badge) side by side and the rest one under the other
 * (`PageSection/Elements`), under a heading row like any other band's.
 */
export default defineBlock({
  type: 'free_section',
  purpose: 'A section composed of single elements, such as texts, buttons, pictures, cards and grids of them, in the order you add them, under an optional heading. Small elements stand side by side, the rest one under the other. Use it for what no ready section does.',
  version: 1,
  kinds: ['section'],
  schema: z.object({
    eyebrow: builderField.text(100).optional(),
    heading: builderField.text(200).optional(),
    subheading: builderField.text(500).optional(),
    // Left out, the elements start at the edge the text is read from.
    align: z.enum(['center', 'end']).optional(),
    // Left out, as wide as the store's pages.
    width: z.enum(['narrow', 'medium']).optional(),
    // Left out, the plain ground of a band, as in any other section. Not on a tint of the store's colour (`soft`, `primary`): any element may stand here, and not every one reads on it.
    surface: z.enum(['muted', 'ink']).optional(),
  }),
  translatable: ['/eyebrow', '/heading', '/subheading'],
  children: { allowed: ELEMENT_TYPES },
  itemList: 'elements',
  limits: { maxBlocks: 50 },
  presets: [{ id: BUILDER_DEFAULT_PRESET, blocks: [{ type: 'text' }, { type: 'button' }] }],
  editor: { title: ['heading'], category: 'layout' },
})
