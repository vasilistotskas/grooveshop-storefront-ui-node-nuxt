import * as z from 'zod'

/**
 * The contact page as one band: its copy and a hint. The offices come from the
 * store's own settings and the form's labels are interface text, so neither is a setting.
 * Its button to the contact page is its static `primaryButton` part, an element a
 * merchant can hide but not remove (version 3 made it).
 */
export default defineBlock({
  type: 'contact_panel',
  purpose: `A contact band on a tint of the store's primary colour unless another surface is chosen: an eyebrow, a heading and an intro text, the store's phone as a large headline with its email, the address and the opening hours beside them, a hint line and a button to the contact page. The details come from the store's own settings. Use it as the body of a contact page or near the foot of another.`,
  version: 3,
  kinds: ['section'],
  schema: z.object({
    eyebrow: builderField.text(100).optional(),
    heading: builderField.text(200).optional(),
    body: builderField.text(600).optional(),
    hint: builderField.text(400).optional(),
    surface: builderField.primaryBandSurface().optional(),
  }),
  translatable: ['/eyebrow', '/heading', '/body', '/hint'],
  static: { primaryButton: 'button' },
  upgrade: {
    1: [{ do: 'rename', at: '/title', to: '/heading' }],
    2: [{ do: 'part', slot: 'primaryButton', type: 'button@1', settings: {} }],
  },
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { title: ['heading'], category: 'store' },
})
