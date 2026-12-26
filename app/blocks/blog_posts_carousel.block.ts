import * as z from 'zod'

/**
 * The latest blog posts as a carousel. Its "see all" link is its static part,
 * a `button` element (version 4 moved its text and link into it).
 */
export default defineBlock({
  type: 'blog_posts_carousel',
  purpose: 'The latest blog posts as a swipeable carousel of cards, with a see-all button. Use it where a page should tease the blog in a compact row.',
  version: 4,
  kinds: ['section'],
  feature: 'blog',
  schema: z.object(builderField.blogRail(12)),
  translatable: ['/heading', '/subheading'],
  static: { seeAllButton: 'button' },
  upgrade: {
    1: [{ do: 'blogRail', limit: 6, most: 12 }],
    2: [{ do: 'map', at: '/surface', values: { default: null } }],
    3: [{ do: 'part', slot: 'seeAllButton', type: 'button@1', settings: { label: '/ctaText', to: '/ctaLink' } }],
  },
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: { posts: { mode: 'filter', ordering: 'newest', limit: 6 } } }],
  editor: { category: 'blog' },
})
