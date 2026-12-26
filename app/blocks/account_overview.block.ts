import * as z from 'zod'

/** The outlet of the account's overview: the design's own page, drawn inside the account's frame (`Storefront/AccountPage.vue`). */
export default defineBlock({
  type: 'account_overview',
  purpose: 'The working part of the first page of a customer\'s account: the latest order, the rewards and the profile at a glance, with the way to every other page of the account. The page always draws it once and first; other sections go below it, at the width of the account\'s column.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['account'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'store' },
})
