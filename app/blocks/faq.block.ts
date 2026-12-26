import * as z from 'zod'

/**
 * Questions and answers, as an accordion. The link to the contact page, in the
 * sentence that sends a shopper there when the answer is not here, is its static
 * `contactButton` part, a `button` element a merchant can hide but not remove
 * (version 3 made it); hiding it hides the whole sentence.
 */
export default defineBlock({
  type: 'faq',
  purpose: 'Questions and answers as an accordion where one or several answers can be open, with the heading and subheading beside it on a desk and above it on a phone (a default heading shows when none is set), and, while no subheading is set, a line with a link to the contact page for what is not answered. Use it for common questions on a product, shipping or home page.',
  version: 3,
  kinds: ['section'],
  schema: z.object({
    surface: builderField.surface().optional(),
    heading: builderField.text(200).optional(),
    subheading: builderField.text(500).optional(),
    multiple: builderField.boolean().optional(),
  }),
  static: { contactButton: 'button' },
  upgrade: {
    1: [{ do: 'map', at: '/surface', values: { default: null } }],
    2: [{ do: 'part', slot: 'contactButton', type: 'button@1', settings: {} }],
  },
  translatable: ['/heading', '/subheading'],
  // Thirty questions and the contact part, which counts among its blocks.
  limits: { maxBlocks: 31 },
  children: { allowed: ['faq_item'], maxDepth: 1 },
  childList: { faq_item: 'items' },
  presets: [{ id: BUILDER_DEFAULT_PRESET, blocks: Array.from({ length: 3 }, () => ({ type: 'faq_item' })) }],
  editor: { title: ['heading'], category: 'content' },
})
