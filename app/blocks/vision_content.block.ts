import * as z from 'zod'

/** A full-page content section of webside's own design: its copy is the design's, so it takes no settings. */
export default defineBlock({
  type: 'vision_content',
  purpose: `The vision page of webside's own design: a two-column hero with the store's mission in the design's fixed Greek copy. Use it only as the body of webside's vision page.`,
  version: 1,
  kinds: ['section'],
  designs: ['webside'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'content' },
})
