import * as z from 'zod'

/** The working part of the page of an address nobody serves, drawn by the design's error page (`ErrorScreen.vue`). */
export default defineBlock({
  type: 'not_found',
  purpose: 'The working part of the page of an address nobody serves: the message, the search and the way out. The page always draws it once and answers 404; other sections go above or below it.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['not-found'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'store' },
})
