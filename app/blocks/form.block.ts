import * as z from 'zod'
import { FIELD_TYPES } from '~~/shared/builder/nuxt-ui/blocks'

/**
 * A form a store makes: its fields (`FIELD_TYPES`), and small texts between
 * them, in the order given. Django reads it out of the published page to check
 * and keep what a visitor sends, so the names of its settings and of its
 * fields' are a contract (`docs/builder/forms.md` there), and it refuses to
 * publish one with no name, no purpose or no field.
 */
export default defineBlock({
  type: 'form',
  purpose: 'A form of the store\'s own: fields a visitor fills in and sends, such as to ask for an offer or book a visit. The store reads the answers in its admin and by email. It needs a name (for the store\'s team), a purpose (what the answers are for, which the visitor reads) and at least one field, each with a label. Never ask for health data or other special categories, passwords or card numbers. For a message to the store there is the contact page, and for the newsletter newsletter_signup.',
  version: 1,
  kinds: ['block'],
  schema: z.object({
    /** What the store's team finds its answers by, so the same in every language; no visitor reads it. */
    name: builderField.text(100).optional(),
    purpose: builderField.text(500).optional(),
    /** What it says once it is sent. */
    thanks: builderField.text(500).optional(),
    /** It shows and takes no answer. */
    disabled: builderField.boolean().optional(),
  }),
  translatable: ['/purpose', '/thanks'],
  children: { allowed: [...FIELD_TYPES, 'alert', 'separator', 'text'] },
  itemList: 'elements',
  static: { submitButton: 'button' },
  limits: { maxBlocks: 50 },
  presets: [{ id: BUILDER_DEFAULT_PRESET, blocks: [{ type: 'input' }] }],
  editor: {
    title: ['name'],
    more: ['disabled'],
    // It sends the form, and does nothing else.
    partSettings: { submitButton: ['label', 'color', 'variant', 'size', 'icon', 'trailingIcon', 'block'] },
  },
})
