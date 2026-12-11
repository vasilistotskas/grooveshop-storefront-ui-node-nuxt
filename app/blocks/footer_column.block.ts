import * as z from 'zod'

/** A heading of the footer with its own links. One column of the footer may show the store's legal details under its links. */
export default defineBlock({
  type: 'footer_column',
  purpose: `One column of the footer: a heading with an icon and a list of links, and optionally the store's legal details under the links. Add one per group of links.`,
  version: 2,
  kinds: ['block'],
  schema: z.object({
    label: builderField.requiredText(100),
    icon: builderField.icon().optional(),
    showsMerchantIdentity: builderField.boolean().optional(),
  }),
  upgrade: { 1: upgradeIconSetting },
  translatable: ['/label'],
  children: { allowed: ['nav_link'], maxDepth: 1 },
  childList: { nav_link: 'children' },
  presets: [{ id: BUILDER_DEFAULT_PRESET, blocks: Array.from({ length: 3 }, () => ({ type: 'nav_link' })) }],
  editor: { title: ['label'] },
})
