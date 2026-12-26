import * as z from 'zod'

/** The badge's own icon: its preset's, and the mark its upgrades give a badge left with neither a picture nor an icon. */
const TRUST_BADGE_ICON: BuilderIcon = 'i-lucide-shield-check'

/** One mark of a trust row: how you pay, who delivers, or that the store answers agents. */
export default defineBlock({
  type: 'trust_badge',
  purpose: 'One mark of a trust row: a payment method, a carrier, an agent-readiness note or a custom mark, shown as a picture or icon with a label and an optional link. Add one per mark.',
  version: 3,
  kinds: ['block'],
  schema: z.object({
    kind: z.enum(['payment', 'shipping', 'ai', 'custom']),
    label: builderField.requiredText(60),
    image: builderField.ref('media', { onMissing: 'empty' }).optional(),
    icon: builderField.icon().optional(),
    href: builderField.link().optional(),
  })
    // A badge with neither a logo nor an icon would be a bare word in a row of marks.
    // The rule is stated in the catalogue too, so Django refuses it on save.
    .refine(badge => badge.image !== undefined || Boolean(badge.icon), { message: 'needs image or icon' })
    .meta({ anyOf: [{ required: ['image'] }, { required: ['icon'] }] }),
  upgrade: {
    1: [
      { do: 'icon' },
      { do: 'mark', icon: TRUST_BADGE_ICON },
    ],
    2: [
      { do: 'drop', at: '/imageUrl' },
      { do: 'mark', icon: TRUST_BADGE_ICON },
    ],
  },
  translatable: ['/label'],
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: { kind: 'custom', icon: TRUST_BADGE_ICON } }],
  editor: { title: ['label'] },
})
