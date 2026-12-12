import * as z from 'zod'

/**
 * The latest blog posts as a grid. Its "see all" link is its static part, a
 * `button` element (version 5 moved its text and link into it).
 */
export default defineBlock({
  type: 'blog_posts_grid',
  purpose: 'The latest blog posts as a grid of cards with a see-all button; the default and webside designs also take an eyebrow, an icon and a choice of how many show on a phone, which ekfyseosfyteias (season cards) does not. Use it to feature the blog on a home or landing page.',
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
    /** `bold`: the heavier look of the home board (bigger, bolder headings, an accent eyebrow, text links). Left out, the look it always had. */
    look: z.enum(['bold']).optional(),
  }),
  translatable: ['/eyebrow', '/heading', '/subheading'],
  static: { seeAllButton: 'button' },
  upgrade: { 1: upgradeBlogRail(3, 24), 2: upgradeIconSetting, 3: upgradeLeavingOutDefaults({ '/surface': 'default' }), 4: upgradeIntoParts({ seeAllButton: { type: 'button@1', settings: { label: '/ctaText', to: '/ctaLink' } } }) },
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: { posts: { mode: 'filter', ordering: 'newest', limit: 3 } } }],
  editor: {
    category: 'blog',
    designSettings: {
      ekfyseosfyteias: ['heading', 'subheading', 'posts', 'seeAllButton'],
    },
  },
})
