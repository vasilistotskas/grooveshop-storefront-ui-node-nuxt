import * as z from 'zod'

/** The `language_select` element: the design's own control for the languages the store serves. */
export default defineBlock({
  type: 'language_select',
  purpose: `The control that changes the language of the store, the same as in its header. Use it on a page visitors from abroad land on; a store with one language draws nothing for it.`,
  version: 1,
  kinds: ['block'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
})
