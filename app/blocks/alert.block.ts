import * as z from 'zod'

/**
 * The `UAlert` element, drafted from Nuxt UI's `AlertProps` by
 * `scripts/builder/draft-element.ts alert` and reviewed: its settings are the
 * same wherever a section holds it. A setting left out draws what the section
 * around it draws.
 */
export default defineBlock({
  type: 'alert',
  purpose: `A highlighted box with a title, a description and an icon, in a colour and style, for a notice the visitor should not miss, such as a delivery delay or a change of opening hours.`,
  version: 1,
  kinds: ['block'],
  schema: z.object({
    title: builderField.text(100).optional(),
    description: builderField.text(500).optional(),
    icon: builderField.icon().optional(),
    color: z.enum(['primary', 'secondary', 'success', 'info', 'warning', 'error', 'neutral']).optional(),
    variant: z.enum(['solid', 'outline', 'soft', 'subtle']).optional(),
  }),
  translatable: ['/title', '/description'],
  // Starts empty: a part a section is given, or one added, says nothing until the merchant writes it.
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
  editor: { title: ['title', 'description'] },
})
