import * as z from 'zod'

/**
 * The reviews of the product the page shows. It names no store feature: a
 * store that turns reviews on finds them on the page it saved while they were
 * off, and one that turns them off keeps a page it can save.
 */
export default defineBlock({
  type: 'product_reviews',
  purpose: 'The customer reviews of the product the visitor opened: the average rating, a button to write a review and the reviews themselves. Only on the product page, once. It draws nothing while the store has reviews turned off.',
  version: 1,
  kinds: ['section'],
  templates: ['product'],
  limits: { maxPerTemplate: 1 },
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'products' },
})
