import * as z from 'zod'

/** Vertical space between two bands. */
export default defineBlock({
  type: 'spacer',
  purpose: 'Empty vertical space between two bands, in a small, medium (the default), large or extra large height. Use it to give a section room that its own padding does not.',
  version: 2,
  kinds: ['section'],
  schema: z.object({
    height: z.enum(['sm', 'lg', 'xl']).optional(),
  }),
  upgrade: {
    1: [{ do: 'map', at: '/height', values: { md: null } }],
  },
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'layout' },
})
