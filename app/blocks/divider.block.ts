import * as z from 'zod'

/** A rule between two bands; `thread` is the woven strip drawn from the store's own colours. */
export default defineBlock({
  type: 'divider',
  purpose: `A thin horizontal rule between two bands, optionally the woven thread strip drawn from the store's own colours. Use it to separate sections that share a background.`,
  version: 2,
  kinds: ['section'],
  schema: z.object({
    variant: z.enum(['thread']).optional(),
  }),
  upgrade: {
    1: [{ do: 'map', at: '/variant', values: { line: null } }],
  },
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'layout' },
})
