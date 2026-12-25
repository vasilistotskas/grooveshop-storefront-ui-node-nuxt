import * as z from 'zod'

/** The working part of the page that sells gift cards, drawn by the page (`providePageDrawing`): what the buyer pays for, the terms and the button that pays are one section, so none is ever without the others. */
export default defineBlock({
  type: 'gift_card_purchase',
  purpose: 'The working part of the gift cards page: the amount, the recipient, the message, the terms and the right of withdrawal, the total and the button that pays, always together. The page always draws it once; other sections go above or below it.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['gift-cards'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'store' },
})
