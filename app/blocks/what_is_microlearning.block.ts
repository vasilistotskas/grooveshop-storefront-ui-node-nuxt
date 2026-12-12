import * as z from 'zod'

/** A full-page content section of webside's own design: its copy is the design's, so it takes no settings. */
export default defineBlock({
  type: 'what_is_microlearning',
  purpose: `A hero of webside's own design that explains what microlearning is, in the design's fixed copy with links. Use it only on webside's microlearning page.`,
  version: 1,
  kinds: ['section'],
  designs: ['webside'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'content' },
})
