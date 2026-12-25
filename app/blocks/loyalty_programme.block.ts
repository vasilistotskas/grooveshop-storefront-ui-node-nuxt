import * as z from 'zod'

/** The working part of the page of the store's loyalty programme, drawn by the page (`providePageDrawing`). */
export default defineBlock({
  type: 'loyalty_programme',
  purpose: 'The working part of the loyalty page: how points are earned and spent, the tiers and the questions, from the store\'s loyalty settings. The page always draws it once; other sections go above or below it.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['loyalty-program'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'store' },
})
