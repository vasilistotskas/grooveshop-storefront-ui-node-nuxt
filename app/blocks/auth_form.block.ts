import * as z from 'zod'

/** The outlet of the sign-in and the sign-up pages: the body of the page the visitor is on, drawn inside the frame its design has for them (`Storefront/AuthPage.vue`). */
export default defineBlock({
  type: 'auth_form',
  purpose: 'The working part of the pages where a customer signs in or makes an account: the form of the page they are on, with its errors, its other ways in and its consent texts. On the sign-in template that is also a code sent by email, the second step, a new password, the email to confirm and saying again that it is them. The page always draws it once and first; other sections go below it.',
  version: 1,
  kinds: ['section'],
  anchorOf: ['sign-in', 'sign-up'],
  schema: z.object({}),
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { category: 'store' },
})
