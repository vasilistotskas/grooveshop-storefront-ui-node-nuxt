import * as z from 'zod'

/** The working part of the page of the store's offers, drawn by the page (`providePageDrawing`). */
export default defineBlock({
  type: 'offers_listing',
  purpose: 'The working part of the offers page: the heading, the filter and the offers that run now, each with its code. The page always draws it once; other sections go above or below it.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['offers'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'store' },
})
