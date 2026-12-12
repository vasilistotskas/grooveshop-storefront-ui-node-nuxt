import * as z from 'zod'

/** A full-page content section of webside's own design: its copy is the design's, so it takes no settings. */
export default defineBlock({
  type: 'why_microlearning',
  purpose: `A hero of webside's own design that explains why microlearning works, in the design's fixed copy with links, mirrored from the what-is section. Use it only on webside's microlearning page.`,
  version: 1,
  kinds: ['section'],
  designs: ['webside'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'content' },
})
