import * as z from 'zod'

/**
 * The product page's working part: everything a shopper decides and buys with,
 * and everything the law asks a product page to say. None of it is a setting or
 * a part, so no document can lose it. `extras` is its open slot, an
 * `element_group` the merchant fills with elements.
 */
export default defineBlock({
  type: 'product_main',
  purpose: 'The working part of the product page: the photographs, the name, the price, the stock, the variants, the quantity and the buy button, the store\'s promises, the description with the specifications, and the manufacturer and safety information of the product the visitor opened. The page always draws it once; other sections go above or below it. Its extras slot takes a few small elements under the promises, such as a badge or a notice.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['product'],
  schema: z.object({}),
  static: { extras: 'element_group' },
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'products' },
})
