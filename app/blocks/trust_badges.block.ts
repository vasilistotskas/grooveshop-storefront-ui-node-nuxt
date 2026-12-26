import * as z from 'zod'

/** How you pay, who delivers and, for a store that answers agents, that it is agent-readable. */
export default defineBlock({
  type: 'trust_badges',
  purpose: 'A row of marks that show how you pay, who delivers and, for a store that answers agents, that it is agent-readable, under an optional heading, optionally scrolling as a marquee. Use it near the checkout or the foot of a page.',
  version: 3,
  kinds: ['section'],
  schema: z.object({
    surface: builderField.surface().optional(),
    heading: builderField.text(200).optional(),
    marquee: builderField.boolean().optional(),
  }),
  translatable: ['/heading'],
  upgrade: {
    1: [{ do: 'rename', at: '/title', to: '/heading' }],
    2: [{ do: 'map', at: '/surface', values: { default: null } }],
  },
  limits: { maxBlocks: 12 },
  children: { allowed: ['trust_badge'], maxDepth: 1 },
  childList: { trust_badge: 'items' },
  presets: [{ id: BUILDER_DEFAULT_PRESET, blocks: Array.from({ length: 3 }, () => ({ type: 'trust_badge' })) }],
  editor: { title: ['heading'], category: 'trust' },
})
