import * as z from 'zod'

/** The store's story as a timeline. */
export default defineBlock({
  type: 'story_timeline',
  purpose: `The store's story as a vertical timeline of dated entries under a heading and subheading. Use it on an about page.`,
  version: 3,
  kinds: ['section'],
  schema: z.object({
    heading: builderField.text(200).optional(),
    subheading: builderField.text(500).optional(),
    /** `ink`: the theme's dark scheme on either page mode. */
    surface: z.enum(['muted', 'ink']).optional(),
    /** `magazine`: large display headings, generous space and dashed rules. Left out, the look it always had. */
    look: z.enum(['magazine']).optional(),
  }),
  translatable: ['/heading', '/subheading'],
  upgrade: {
    1: [{ do: 'rename', at: '/title', to: '/heading' }],
    2: [{ do: 'map', at: '/surface', values: { default: null } }],
  },
  limits: { maxBlocks: 20 },
  children: { allowed: ['timeline_entry'], maxDepth: 1 },
  childList: { timeline_entry: 'items' },
  presets: [{ id: BUILDER_DEFAULT_PRESET, blocks: Array.from({ length: 3 }, () => ({ type: 'timeline_entry' })) }],
  editor: {
    title: ['heading'],
    category: 'content',
  },
})
