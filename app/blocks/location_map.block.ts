import * as z from 'zod'

/** The store's location: its own pin, and an https embed when the store has one. */
export default defineBlock({
  type: 'location_map',
  purpose: `The store's location: an address and a map, embedded when the store gives an https embed address whose origin its settings allow (otherwise the browser blocks it), else the platform map at the store's own location, under an optional title. Use it on a contact or about page.`,
  version: 2,
  kinds: ['section'],
  schema: z.object({
    title: builderField.text(200).optional(),
    surface: builderField.surface().optional(),
    embedUrl: builderField.httpsUrl().optional(),
    address: builderField.text(300).optional(),
  }),
  upgrade: {
    1: [{ do: 'map', at: '/surface', values: { default: null } }],
  },
  translatable: ['/title', '/address'],
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { title: ['title'], category: 'store' },
})
