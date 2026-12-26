import * as z from 'zod'

/** The `blog_posts` element: posts of the store's blog among other elements. What it lists is a data setting, read by the page route as a section's is. */
export default defineBlock({
  type: 'blog_posts',
  purpose: 'A few posts of the store\'s blog among other elements, with their picture, date and title: the newest, those of a category, or hand-picked ones. Use it beside a text or in a tab; for a full-width band of posts use blog_posts_grid.',
  version: 1,
  kinds: ['block'],
  feature: 'blog',
  schema: z.object({
    // Left empty by the store, it is a note on the editor's preview and nothing on the page: what stands beside it stays.
    posts: builderField.query('blogPost', { onEmpty: 'empty', maxLimit: 12 }),
    /** Left out, side by side. */
    orientation: z.enum(['vertical']).optional(),
    /** Left out, in a frame. */
    variant: z.enum(['soft', 'naked']).optional(),
  }),
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: { posts: { mode: 'filter', ordering: 'newest', limit: 3 } } }],
})
