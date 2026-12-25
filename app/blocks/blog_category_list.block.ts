import * as z from 'zod'

/** The working part of the list of the blog's categories, drawn by the page (`providePageDrawing`). */
export default defineBlock({
  type: 'blog_category_list',
  purpose: 'The working part of the page that lists the blog\'s categories: the heading and the categories, each with a link to its posts. The page always draws it once; other sections go above or below it.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['blog-categories'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'blog' },
})
