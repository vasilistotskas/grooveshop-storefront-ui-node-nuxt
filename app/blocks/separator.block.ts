import * as z from 'zod'

/**
 * The `USeparator` element, drafted from Nuxt UI's `SeparatorProps` by
 * `scripts/builder/draft-element.ts separator` and reviewed: its settings are the
 * same wherever a section holds it. A setting left out draws what the section
 * around it draws.
 */
export default defineBlock({
  type: 'separator',
  purpose: `A thin line, solid, dashed or dotted, in a colour and thickness, with an optional label or icon in it, that divides parts inside a section. For a rule between two sections, use the divider.`,
  version: 1,
  kinds: ['block'],
  schema: z.object({
    label: builderField.text(100).optional(),
    icon: builderField.icon().optional(),
    color: z.enum(['primary', 'secondary', 'success', 'info', 'warning', 'error', 'neutral']).optional(),
    size: z.enum(['xs', 'sm', 'md', 'lg', 'xl']).optional(),
    type: z.enum(['solid', 'dashed', 'dotted']).optional(),
    orientation: z.enum(['horizontal', 'vertical']).optional(),
    position: z.enum(['start', 'center', 'end']).optional(),
  }),
  translatable: ['/label'],
  // Starts empty: a part a section is given, or one added, says nothing until the merchant writes it.
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
  editor: { title: ['label'] },
})
