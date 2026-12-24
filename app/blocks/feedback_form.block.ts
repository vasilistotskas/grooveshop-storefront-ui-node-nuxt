import * as z from 'zod'

/** The feedback page's working part: its heading and the form. */
export default defineBlock({
  type: 'feedback_form',
  purpose: 'The working part of the feedback page: the page heading and the short feedback form. The page always draws it once; other sections go above or below it.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['feedback'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'store' },
})
