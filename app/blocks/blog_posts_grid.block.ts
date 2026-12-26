import * as z from 'zod'

/**
 * The latest blog posts as a grid. Its "see all" link is its static part, a
 * `button` element (version 5 moved its text and link into it).
 */
export default defineBlock({
  type: 'blog_posts_grid',
  purpose: 'The latest blog posts as a grid of cards with a see-all button, an eyebrow and a choice of how many show on a phone; the magazine look draws season cards, each with the season and month of its post. Use it to feature the blog on a home or landing page.',
  version: 5,
  kinds: ['section'],
  feature: 'blog',
  schema: z.object({
    ...builderField.blogRail(24),
    /** Below `sm`: a list of compact rows; left out, the row to swipe. From `sm` up the same either way. */
    phoneLayout: z.enum(['list']).optional(),
    /** The small line above the heading. */
    eyebrow: builderField.text(100).optional(),
    /** How many of the posts a phone shows, the first ones; left out, all of them. */
    phoneLimit: builderField.integer(1, 24).optional(),
    /**
     * `feature`: one card, its copy, icon and button beside a few posts (on
     * a phone the posts as rows and the button last), the card in the
     * section's colour scheme. Left out, a band of cards.
     */
    layout: z.enum(['feature']).optional(),
    /** The icon on the feature card's tile. */
    icon: builderField.icon().optional(),
    /**
     * `bold`: the heavier look of the home board (bigger, bolder headings, an
     * accent eyebrow, text links); `magazine`: large display headings and season
     * cards. Left out, the look it always had.
     */
    look: z.enum(['bold', 'magazine']).optional(),
  }),
  translatable: ['/eyebrow', '/heading', '/subheading'],
  static: { seeAllButton: 'button' },
  upgrade: {
    1: [
      { do: 'rename', at: '/count', to: '/posts/limit' },
      { do: 'rename', at: '/categoryId', to: '/posts/category' },
      { do: 'set', at: '/posts/mode', value: 'filter' },
      { do: 'set', at: '/posts/ordering', value: 'newest' },
      { do: 'set', at: '/posts/limit', value: 3 },
    ],
    2: [{ do: 'icon' }],
    3: [{ do: 'map', at: '/surface', values: { default: null } }],
    4: [{ do: 'part', slot: 'seeAllButton', type: 'button@1', settings: { label: '/ctaText', to: '/ctaLink' } }],
  },
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: { posts: { mode: 'filter', ordering: 'newest', limit: 3 } } }],
  editor: {
    category: 'blog',
  },
})
