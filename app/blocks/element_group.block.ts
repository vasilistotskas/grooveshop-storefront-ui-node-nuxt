import * as z from 'zod'

/**
 * An open slot: a row of elements a section holds in a place of its own, such
 * as a hero's extras. It is a static part of the section that takes children
 * (a merchant adds, orders and removes them, up to six), and says nothing
 * itself: its settings are none, its children are drawn by
 * `PageSection/ElementGroup`, one `PageSection/Element` each, in the order
 * they were given.
 */
export default defineBlock({
  type: 'element_group',
  purpose: `A row of small elements a section holds in a slot of its own, such as extra buttons, a badge or a notice next to its main content, in the order the merchant gave them, up to six. It is part of a section that offers the slot, never added on its own.`,
  version: 1,
  kinds: ['block'],
  schema: z.object({}),
  children: { allowed: ['badge', 'button', 'separator', 'alert', 'avatar', 'image'] },
  itemList: 'elements',
  limits: { maxBlocks: 6 },
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
})
