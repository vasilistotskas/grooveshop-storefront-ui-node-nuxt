import * as z from 'zod'

/**
 * One card of a features grid: a title, a line and an icon, and where the
 * merchant wants them a picture, a link and elements of its own. The elements
 * are its children, not a slot's (`element_group`): the card has one place for
 * them, so a slot would be a level that says nothing.
 */
export default defineBlock({
  type: 'feature_item',
  purpose: 'One card of a features grid: a title and a short line of text, with an icon, unless the grid draws seals, an optional picture above them and an optional link that takes a click anywhere on the card. Under the text it holds up to six elements, such as a badge or a button. Add one per thing the store offers.',
  version: 2,
  kinds: ['block'],
  schema: z.object({
    title: builderField.requiredText(100),
    text: builderField.text(500).optional(),
    icon: builderField.icon().optional(),
    image: builderField.ref('media', { onMissing: 'empty' }).optional(),
    // An explicit choice: an empty description never means decorative.
    imageDecorative: builderField.boolean().optional(),
    to: builderField.link().optional(),
  }),
  upgrade: {
    1: [{ do: 'icon' }],
  },
  translatable: ['/title', '/text'],
  // No `image`: the card's picture is a setting, above its title.
  children: { allowed: ['badge', 'button', 'separator', 'alert', 'avatar'] },
  itemList: 'elements',
  limits: { maxBlocks: 6 },
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { title: ['title'] },
})
