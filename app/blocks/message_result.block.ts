import * as z from 'zod'

/** The outlet of the pages a mail's or a payment's own address opens: the body of the address the visitor is on, drawn by the page (`Storefront/MessagePage.vue`). */
export default defineBlock({
  type: 'message_result',
  purpose: 'The working part of the pages a mail or a payment leads to (confirm the newsletter, confirm an alert, stop the mail, the result of a gift card payment): what happened, and the button to press. The page always draws it once and first; other sections go below it.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['message'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'store' },
})
