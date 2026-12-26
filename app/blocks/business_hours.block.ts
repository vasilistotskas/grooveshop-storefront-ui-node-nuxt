import * as z from 'zod'

/** The opening hours, read from the store's own settings. */
export default defineBlock({
  type: 'business_hours',
  purpose: `The store's opening hours as a table, with an open-now or closed-now badge, read from the store's own settings. Use it on a contact or location page; it draws nothing when the store has no hours.`,
  version: 2,
  kinds: ['section'],
  schema: z.object({
    title: builderField.text(200).optional(),
    surface: builderField.surface().optional(),
  }),
  upgrade: {
    1: [{ do: 'map', at: '/surface', values: { default: null } }],
  },
  translatable: ['/title'],
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { title: ['title'], category: 'store' },
})
