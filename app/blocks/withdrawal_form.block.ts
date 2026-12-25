import * as z from 'zod'

/** The withdrawal page's working part: the function the law asks for, on every store. */
export default defineBlock({
  type: 'withdrawal_form',
  purpose: 'The working part of the withdrawal page: the page heading and the form a shopper withdraws from an order or a gift card purchase with, which the law asks every store to offer. The page always draws it once; other sections go above or below it.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['withdrawal'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'store' },
})
