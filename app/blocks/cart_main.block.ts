import * as z from 'zod'

/**
 * The cart's working part: the lines with their stock warnings, the total, the
 * checkout button with the store's delivery and payment, the reminder of an
 * order that was not paid, and what an empty cart says. None of it is a setting
 * or a part, so no document can lose it. `extras` is its open slot, an
 * `element_group` the merchant fills with elements.
 */
export default defineBlock({
  type: 'cart_main',
  purpose: 'The working part of the cart: the products in it with their stock warnings, the total, the checkout button with how the store delivers and is paid, the reminder of an order that waits for its payment, and what an empty cart says. The page always draws it once and first; other sections go below it. Its extras slot takes a few small elements under the products, such as a badge or a notice; an empty cart does not draw them.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['cart'],
  schema: z.object({}),
  static: { extras: 'element_group' },
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'store' },
})
