import * as z from 'zod'

/** The products suggested beside the one the page shows. It names no store feature, as `product_reviews`. */
export default defineBlock({
  type: 'product_suggestions',
  purpose: 'Products suggested beside the one the visitor opened, chosen by the store\'s suggestion settings: related products, or replacements when it is sold out (webside shows the replacements beside the price instead). Only on the product page, once. It draws nothing while the store has suggestions turned off or there is nothing to suggest.',
  version: 1,
  kinds: ['section'],
  templates: ['product'],
  limits: { maxPerTemplate: 1 },
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'products' },
})
