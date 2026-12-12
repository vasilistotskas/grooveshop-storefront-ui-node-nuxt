import * as z from 'zod'

/**
 * The `UAvatar` element, drafted from Nuxt UI's `AvatarProps` by
 * `scripts/builder/draft-element.ts avatar` and reviewed: its settings are the
 * same wherever a section holds it. A setting left out draws what the section
 * around it draws.
 */
export default defineBlock({
  type: 'avatar',
  purpose: `A round picture of a person or a brand, drawn from a picture of the media library, an icon or a short text such as initials when there is no picture, in a size and a colour. Use it for a person who is quoted or who signs a text.`,
  version: 1,
  kinds: ['block'],
  schema: z.object({
    src: builderField.ref('media', { onMissing: 'empty' }).optional(),
    alt: builderField.text(100).optional(),
    icon: builderField.icon().optional(),
    text: builderField.text(10).optional(),
    color: z.enum(['primary', 'secondary', 'success', 'info', 'warning', 'error', 'neutral']).optional(),
    size: z.enum(['3xs', '2xs', 'xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl']).optional(),
  }),
  translatable: ['/alt', '/text'],
  // Starts empty: a part a section is given, or one added, says nothing until the merchant writes it.
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
  editor: { title: ['alt', 'text'] },
})
