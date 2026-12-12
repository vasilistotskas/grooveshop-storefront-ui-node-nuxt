import * as z from 'zod'

/**
 * The `UButton` element, drafted from Nuxt UI's `ButtonProps` by
 * `scripts/builder/draft-element.ts button` and reviewed: a button wherever a
 * section has one, with the same settings everywhere. A setting left out draws
 * what the section around it draws.
 */
export default defineBlock({
  type: 'button',
  purpose: `A button or link button with a label, a destination, an icon and a colour, size and variant. It is the part sections use for their calls to action, one for each button a section has, such as a hero banner's primary and secondary button.`,
  version: 1,
  kinds: ['block'],
  schema: z.object({
    label: builderField.text(100).optional(),
    to: builderField.link().optional(),
    color: z.enum(['primary', 'secondary', 'success', 'info', 'warning', 'error', 'neutral']).optional(),
    variant: z.enum(['solid', 'outline', 'soft', 'subtle', 'ghost', 'link']).optional(),
    size: z.enum(['xs', 'sm', 'md', 'lg', 'xl']).optional(),
    icon: builderField.icon().optional(),
  }),
  translatable: ['/label'],
  // Starts empty: a part a section is given, or one added, says nothing until the merchant writes it.
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
  editor: { title: ['label'] },
})
