import * as z from 'zod'

/**
 * The `UButton` element, drafted from Nuxt UI's `ButtonProps` by
 * `scripts/builder/draft-element.ts button` and reviewed: its settings are the
 * same wherever a section holds it. A setting left out draws what the section
 * around it draws.
 *
 * `action` is the platform's own, no prop of `UButton`: what the button does
 * instead of following `to` (`PageSection/ButtonAction`). One button does one
 * thing, so it holds one of the two at most.
 */
export default defineBlock({
  type: 'button',
  purpose: `A button or link button with a label, an icon, a colour, size and variant, and one thing it does: it follows a link (to), or it adds a product to the cart or to the favourites, or copies the code of an offer (action). It is the part sections use for their calls to action, one for each button a section has, such as a hero banner's primary and secondary button.`,
  version: 1,
  kinds: ['block'],
  schema: z.object({
    label: builderField.text(100).optional(),
    action: builderField.action().optional(),
    to: builderField.link().optional(),
    color: z.enum(['primary', 'secondary', 'success', 'info', 'warning', 'error', 'neutral']).optional(),
    variant: z.enum(['solid', 'outline', 'soft', 'subtle', 'ghost', 'link']).optional(),
    size: z.enum(['xs', 'sm', 'md', 'lg', 'xl']).optional(),
    icon: builderField.icon().optional(),
  })
    // The rule is stated in the catalogue too, so Django refuses it on save.
    .refine(button => button.to === undefined || button.action === undefined, { message: 'holds a link or an action, not both' })
    .meta({ not: { required: ['to', 'action'] } }),
  translatable: ['/label'],
  // Starts empty: a part a section is given, or one added, says nothing until the merchant writes it.
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
  editor: { title: ['label'] },
})
