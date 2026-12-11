import * as z from 'zod'

/** Questions and answers, as an accordion. */
export default defineBlock({
  type: 'faq',
  purpose: 'Questions and answers as an accordion under an optional heading and subheading, where one or several answers can be open. Use it for common questions on a product, shipping or home page.',
  version: 2,
  kinds: ['section'],
  schema: z.object({
    surface: builderField.surface().optional(),
    heading: builderField.text(200).optional(),
    subheading: builderField.text(500).optional(),
    multiple: builderField.boolean().optional(),
  }),
  upgrade: { 1: upgradeLeavingOutDefaults({ '/surface': 'default' }) },
  translatable: ['/heading', '/subheading'],
  limits: { maxBlocks: 30 },
  children: { allowed: ['faq_item'], maxDepth: 1 },
  childList: { faq_item: 'items' },
  presets: [{ id: BUILDER_DEFAULT_PRESET, blocks: Array.from({ length: 3 }, () => ({ type: 'faq_item' })) }],
  editor: { title: ['heading'], category: 'content' },
})
