import * as z from 'zod'

/** The `page_trail` element: the page's trail in the place the store gives it, in place of the one at its top (`withPlacedTrail`). */
export default defineBlock({
  type: 'page_trail',
  purpose: 'The trail of the page it stands in: links from the home page to where the page is, made by the store, so there is nothing to type. A page of the storefront already has it at its top, so there add this only to move it; a page holds one at most. Put it where it always shows: in a window, a popover, a tab, an accordion, a stepper or a carousel it draws nothing, and the trail stays at the top. A page the store made has a trail only where this stands: home, then the page. It draws nothing where a page has none: on the home page, a message, the 404, the section inside an article and, in the design of webside, the offers, the gift cards and a product category; nor in the header or the footer. To leave the trail out altogether, the merchant turns on the switch in the settings of the page in the editor; no tool does it.',
  version: 1,
  kinds: ['block'],
  schema: z.object({}),
  limits: { maxPerTemplate: 1 },
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
})
