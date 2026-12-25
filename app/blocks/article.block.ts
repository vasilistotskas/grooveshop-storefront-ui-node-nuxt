import * as z from 'zod'

/** The working part of a blog post's page, drawn by the page itself among its sections (`useSectionsAroundAnchor`). */
export default defineBlock({
  type: 'article',
  purpose: 'The working part of the page of a blog post: the title, the author, the picture, the text, the likes, the comments and the related posts. The page always draws it once; other sections go above or below it.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['blog-post'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'blog' },
})
