import * as z from 'zod'

/** A heading of the footer with its own links. One column of the footer may show the store's legal details under its links. */
export default defineBlock({
  type: 'footer_column',
  purpose: `One column of the footer: a heading and a list of links, and optionally the store's legal details under the links. Add one per group of links.`,
  version: 3,
  kinds: ['block'],
  schema: z.object({
    label: builderField.requiredText(100),
    showsMerchantIdentity: builderField.boolean().optional(),
  }),
  upgrade: {
    1: [{ do: 'icon' }],
    2: [{ do: 'drop', at: '/icon' }],
  },
  translatable: ['/label'],
  children: { allowed: ['nav_link'], maxDepth: 1 },
  childList: { nav_link: 'children' },
  presets: [{ id: BUILDER_DEFAULT_PRESET, blocks: Array.from({ length: 3 }, () => ({ type: 'nav_link' })) }],
  editor: { title: ['label'] },
})
