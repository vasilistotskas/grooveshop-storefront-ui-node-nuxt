import * as z from 'zod'

/** The partners and brands a store works with, in a row. */
export default defineBlock({
  type: 'partner_strip',
  purpose: 'The partners and brands a store works with, as names in a row on a dark band with a small label, in the ekfyseosfyteias design only. Use it under a hero or before the footer to show who the store works with.',
  version: 1,
  kinds: ['section'],
  designs: ['ekfyseosfyteias'],
  schema: z.object({
    title: builderField.text(200).optional(),
    label: builderField.text(80).optional(),
  }),
  translatable: ['/title', '/label'],
  limits: { maxBlocks: 12 },
  children: { allowed: ['partner'], maxDepth: 1 },
  childList: { partner: 'items' },
  presets: [{ id: BUILDER_DEFAULT_PRESET, blocks: Array.from({ length: 3 }, () => ({ type: 'partner' })) }],
  editor: { title: ['title', 'label'], category: 'trust' },
})
