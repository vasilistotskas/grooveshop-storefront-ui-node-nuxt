import * as z from 'zod'

/** The outlet of every other page of the account: the body of the page the customer is on, drawn inside the account's frame (`Storefront/AccountPage.vue`). */
export default defineBlock({
  type: 'account_page',
  purpose: 'The working part of every page of a customer\'s account but the first: the page the customer is on, such as their orders, one order with the way to withdraw from it, their addresses, favourites, settings or security. The page always draws it once and first; other sections go below it, on all of those pages alike, at the width of the account\'s column.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['account-page'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'store' },
})
