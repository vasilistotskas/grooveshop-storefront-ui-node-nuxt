import * as z from 'zod'

/** The working part of the page of a text of the store, a legal one too, drawn by the page (`providePageDrawing`). It takes no setting, so nothing in the editor can hide the text, its date or its title. */
export default defineBlock({
  type: 'content_text',
  purpose: 'The working part of the page of every text of the store, the terms of use, the privacy policy, the returns and the cookies among them: the title, the text and the date it last changed. It has no settings: the text is edited in the admin, under content pages. The page always draws it once; other sections go above or below it.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['content-page'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'content' },
})
