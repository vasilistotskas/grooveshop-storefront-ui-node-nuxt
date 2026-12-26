import * as z from 'zod'

/**
 * Blog posts as a list: the same band as the grid, which a store may draw differently.
 *
 * `loadMore` adds a button that reads the next posts of the same list below
 * the ones the band came with (a rule's `limit` is the size of each page). It
 * is optional and absent means off, so no version moves: a node written
 * before it is valid as it is.
 *
 * Its "see all" link is its static part, a `button` element (version 4 moved
 * its text and link into it).
 */
export default defineBlock({
  type: 'blog_posts_list',
  purpose: 'Blog posts as cards: a row to swipe on smaller screens and a grid on wide ones, or a grid at every width while a load-more button reads the next posts and in a store whose design has post cards of its own. Use it for a blog index or any long run of posts.',
  version: 4,
  kinds: ['section'],
  feature: 'blog',
  schema: z.object({
    ...builderField.blogRail(24),
    loadMore: builderField.boolean().optional(),
    /** `magazine`: large display headings and season cards. Left out, the look it always had. */
    look: z.enum(['magazine']).optional(),
  }),
  translatable: ['/heading', '/subheading'],
  static: { seeAllButton: 'button' },
  upgrade: {
    1: [
      { do: 'rename', at: '/pageSize', to: '/posts/limit' },
      { do: 'rename', at: '/count', to: '/posts/limit' },
      { do: 'rename', at: '/categoryId', to: '/posts/category' },
      { do: 'set', at: '/posts/mode', value: 'filter' },
      { do: 'set', at: '/posts/ordering', value: 'newest' },
      { do: 'set', at: '/posts/limit', value: 3 },
    ],
    2: [{ do: 'map', at: '/surface', values: { default: null } }],
    3: [{ do: 'part', slot: 'seeAllButton', type: 'button@1', settings: { label: '/ctaText', to: '/ctaLink' } }],
  },
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: { posts: { mode: 'filter', ordering: 'newest', limit: 6 } } }],
  editor: {
    category: 'blog',
  },
})
