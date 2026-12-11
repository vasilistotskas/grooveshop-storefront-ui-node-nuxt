import * as z from 'zod'

/**
 * The `search` element: the store's search field wherever a section has one,
 * with its own optional question in place of the store search's wording.
 */
export default defineBlock({
  type: 'search',
  purpose: `The store's search field, with an optional placeholder question, the part sections use where they offer a search.`,
  version: 1,
  kinds: ['block'],
  schema: z.object({
    /** The search field's own question, in place of the store search's wording. */
    placeholder: builderField.text(100).optional(),
  }),
  translatable: ['/placeholder'],
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
})
