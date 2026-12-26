import * as z from 'zod'

/** The proof row as a band of its own, for a page whose hero is a photo or a carousel. */
export default defineBlock({
  type: 'stats_strip',
  purpose: 'The proof row as a band of its own: up to four figures, each a large value over a label, on a muted surface. Use it under a hero that is a photo or a carousel.',
  version: 2,
  kinds: ['section'],
  schema: z.object({
    surface: builderField.mutedSurface().optional(),
  }),
  upgrade: {
    1: [{ do: 'map', at: '/surface', values: { muted: null } }],
  },
  limits: { maxBlocks: 4 },
  children: { allowed: ['stat'], maxDepth: 1 },
  childList: { stat: 'items' },
  presets: [{ id: BUILDER_DEFAULT_PRESET, blocks: Array.from({ length: 3 }, () => ({ type: 'stat' })) }],
  editor: { category: 'trust' },
})
