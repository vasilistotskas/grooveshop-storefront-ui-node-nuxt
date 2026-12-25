import * as z from 'zod'

/** The working part of the blog and of a category of it, drawn by the page (`providePageDrawing`). */
export default defineBlock({
  type: 'blog_listing',
  purpose: 'The working part of the blog\'s first page and of every blog category page: the heading, the filters or the sorting, the posts and the links to the other pages of the list. On a category it is headed by the category\'s name and shows the category\'s texts. The page always draws it once; other sections go above or below it.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['blog', 'blog-category'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'blog' },
})
