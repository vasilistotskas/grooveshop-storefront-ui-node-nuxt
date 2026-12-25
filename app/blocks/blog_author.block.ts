import * as z from 'zod'

/** The working part of the page of an author of the blog, drawn by the page (`providePageDrawing`). */
export default defineBlock({
  type: 'blog_author',
  purpose: 'The working part of the page of a blog author: the name, the portrait, the text about the author and the author\'s posts. The page always draws it once; other sections go above or below it.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['blog-author'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'blog' },
})
