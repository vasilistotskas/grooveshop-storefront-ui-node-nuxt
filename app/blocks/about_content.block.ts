import * as z from 'zod'

/** A full-page content section of webside's own design: its copy is the design's, so it takes no settings. */
export default defineBlock({
  type: 'about_content',
  purpose: `The about page of webside's own design: a two-column hero with a headline, the store name and the store's logo or a fixed illustration, and links, in the design's fixed copy. Use it only as the body of webside's about page.`,
  version: 1,
  kinds: ['section'],
  designs: ['webside'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'content' },
})
