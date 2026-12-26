import * as z from 'zod'

/** The `page_trail` element: the page's trail in the place the store gives it, in place of the one at its top (`usePageTrail`). */
export default defineBlock({
  type: 'page_trail',
  purpose: 'The trail of the page it stands in: links from the home page to where the page is, made by the store, so there is nothing to type. A page already has it at its top; a page that holds this element has it here instead. To leave the trail out altogether, set hideTrail in the settings of the page. A page without a trail of its own (the home page, a page the store made) draws nothing for it.',
  version: 1,
  kinds: ['block'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
})
