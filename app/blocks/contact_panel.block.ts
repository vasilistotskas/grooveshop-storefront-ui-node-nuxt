import * as z from 'zod'

/**
 * The contact page as one band: its copy and a hint. The offices come from the
 * store's own settings and the form's labels are interface text, so neither is a setting.
 */
export default defineBlock({
  type: 'contact_panel',
  purpose: `The contact band of the ekfyseosfyteias design on a sage background: an eyebrow, a heading and an intro text, the store's phone as a large headline with its email, the address and the opening hours beside them, and a hint line. The details come from the store's own settings. Use it as the body of that design's contact page.`,
  version: 2,
  kinds: ['section'],
  designs: ['ekfyseosfyteias'],
  schema: z.object({
    eyebrow: builderField.text(100).optional(),
    heading: builderField.text(200).optional(),
    body: builderField.text(600).optional(),
    hint: builderField.text(400).optional(),
  }),
  translatable: ['/eyebrow', '/heading', '/body', '/hint'],
  upgrade: { 1: upgradeTitleIntoHeading },
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { title: ['heading'], category: 'store' },
})
