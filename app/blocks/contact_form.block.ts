import * as z from 'zod'

/** The contact page's working part: the form, the ways to reach the store and its hours. */
export default defineBlock({
  type: 'contact_form',
  purpose: 'The working part of the contact page: the page heading, the contact form and, beside it, the phone, email, addresses and opening hours of the store. The page always draws it once; other sections go above or below it.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['contact'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'store' },
})
