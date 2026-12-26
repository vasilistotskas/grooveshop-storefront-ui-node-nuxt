import * as z from 'zod'

/** What customers say, on a band. */
export default defineBlock({
  type: 'testimonials',
  purpose: 'What customers say, as a band of quote cards under a heading. Use it on a home or product page to build trust.',
  version: 3,
  kinds: ['section'],
  schema: z.object({
    surface: builderField.surface().optional(),
    heading: builderField.text(200).optional(),
  }),
  translatable: ['/heading'],
  upgrade: {
    1: [{ do: 'rename', at: '/title', to: '/heading' }],
    2: [{ do: 'map', at: '/surface', values: { default: null } }],
  },
  limits: { maxBlocks: 20 },
  children: { allowed: ['testimonial'], maxDepth: 1 },
  childList: { testimonial: 'items' },
  presets: [{ id: BUILDER_DEFAULT_PRESET, blocks: Array.from({ length: 3 }, () => ({ type: 'testimonial' })) }],
  editor: { title: ['heading'], category: 'trust' },
})
