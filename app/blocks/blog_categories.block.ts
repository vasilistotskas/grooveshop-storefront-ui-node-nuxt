import * as z from 'zod'

/**
 * The blog's categories, as a rail (`slider`, the default) or as tiles with
 * each category's post count. Its "see all" link is its static part, a
 * `button` element drawn with both its label and its link (version 4 moved
 * its text and link into it).
 */
export default defineBlock({
  type: 'blog_categories',
  purpose: `The blog's categories as a swipeable rail of cards, or as image tiles with each category's post count, under an optional eyebrow, title and subheading. Use it on a blog or home page to send readers into a topic.`,
  version: 4,
  kinds: ['section'],
  feature: 'blog',
  schema: z.object({
    /** The small line above the heading. */
    eyebrow: builderField.text(100).optional(),
    title: builderField.text(200).optional(),
    subheading: builderField.text(500).optional(),
    layout: z.enum(['tiles']).optional(),
    categories: builderField.query('blogCategory', { onEmpty: 'hide' }),
    /** `bold`: the heavier look of the home board (bigger, bolder headings, an accent eyebrow, text links). Left out, the look it always had. */
    look: z.enum(['bold']).optional(),
  }),
  translatable: ['/eyebrow', '/title', '/subheading'],
  static: { seeAllButton: 'button' },
  upgrade: {
    1: [{ do: 'set', at: '/categories', value: { limit: 10 } }],
    2: [{ do: 'map', at: '/layout', values: { slider: null } }],
    3: [{ do: 'part', slot: 'seeAllButton', type: 'button@1', settings: { label: '/ctaText', to: '/ctaLink' } }],
  },
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: { categories: { limit: 10 } } }],
  editor: { title: ['title'], category: 'blog' },
})
