import * as z from 'zod'

/**
 * One entry of a menu. Its `to` is the builder's one link setting
 * (`builderField.link()`): a page of the store, a built-in route, an external
 * https URL, or a record (a page type, a content page, a product, a category, a
 * blog post or a blog category), resolved to its current address when the
 * menu renders (`navigationItems`). A link to something that is gone, or that
 * a switched-off store feature takes away, is hidden, as a link to an
 * unpublished page always was.
 */
export default defineBlock({
  type: 'nav_link',
  purpose: `One entry of a menu or footer column: a label, pointing at a built-in route, an external https address or a record of the store (a product, a category, a blog post, a blog category, a page type or a content page), with an optional icon that only the default design's header menu draws. A link to something that is gone, or that a switched-off store feature takes away, is hidden.`,
  version: 3,
  kinds: ['block'],
  schema: z.object({
    label: builderField.requiredText(100),
    icon: builderField.icon().optional(),
    to: builderField.link(),
  }),
  upgrade: { 1: upgradeIconSetting, 2: upgradeNavLinkTarget },
  translatable: ['/label'],
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: { to: { route: '/' } } }],
  editor: { title: ['label'] },
})
