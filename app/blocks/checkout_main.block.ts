import * as z from 'zod'

/** The outlet of the checkout: each design's `Storefront/Checkout.vue`, drawn as it is inside the frame its design has for it (`Chrome/CheckoutFrame.vue`). What the law asks beside an order is that page's own, so no document reaches it. */
export default defineBlock({
  type: 'checkout_main',
  purpose: 'The working part of the checkout: its three steps (details, delivery, payment) with where the store delivers and how it is paid, the order\'s products, total and delivery beside the order button, the terms, the consents and the payment itself. The page always draws it once and first; other sections go below it, on every step alike, above the line with the withdrawal and the cookie settings that closes the page.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['checkout'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'store' },
})
