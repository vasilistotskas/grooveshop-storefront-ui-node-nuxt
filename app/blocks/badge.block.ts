import * as z from 'zod'

/**
 * The `UBadge` element, drafted from Nuxt UI's `BadgeProps` by
 * `scripts/builder/draft-element.ts badge` and reviewed: its settings are the
 * same wherever a section holds it. A setting left out draws what the section
 * around it draws.
 */
export default defineBlock({
  type: 'badge',
  purpose: `A small pill with a short label and an optional icon, in a colour, style and size, that marks a status or a category such as New or Sale. Use it beside the part it describes.`,
  version: 1,
  kinds: ['block'],
  schema: z.object({
    label: builderField.text(100).optional(),
    color: z.enum(['primary', 'secondary', 'success', 'info', 'warning', 'error', 'neutral']).optional(),
    variant: z.enum(['solid', 'outline', 'soft', 'subtle']).optional(),
    size: z.enum(['xs', 'sm', 'md', 'lg', 'xl']).optional(),
    icon: builderField.icon().optional(),
    trailing: builderField.boolean().optional(),
  }),
  translatable: ['/label'],
  // Starts empty: a part a section is given, or one added, says nothing until the merchant writes it.
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
  editor: { title: ['label'] },
})
