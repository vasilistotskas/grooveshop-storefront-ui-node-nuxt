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
 * its text and link into it). webside's list draws none.
 */
export default defineBlock({
  type: 'blog_posts_list',
  purpose: 'Blog posts as cards: a row to swipe on smaller screens and a grid on wide ones, or a grid at every width in webside and while a load-more button reads the next posts. Use it for a blog index or any long run of posts.',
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
  upgrade: { 1: upgradeBlogRail(3, 24), 2: upgradeLeavingOutDefaults({ '/surface': 'default' }), 3: upgradeIntoParts({ seeAllButton: { type: 'button@1', settings: { label: '/ctaText', to: '/ctaLink' } } }) },
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: { posts: { mode: 'filter', ordering: 'newest', limit: 6 } } }],
  editor: {
    category: 'blog',
    designSettings: {
      webside: ['posts', 'loadMore'],
    },
  },
})
