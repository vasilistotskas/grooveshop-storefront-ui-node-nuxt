import * as z from 'zod'

/**
 * One entry of a menu. It names WHAT it points at, never a typed path: a page
 * of the store (`page`, its page type), a content page (`contentPage`, its
 * slug), a built-in route or an external https URL, exactly one of them. A
 * link to a page that is not in the current release is hidden when the menu
 * renders (`navigationItems`), as a link to an unpublished page always was.
 */
export default defineBlock({
  type: 'nav_link',
  purpose: `One entry of a menu or footer column: a label, pointing at a page of the store, a content page, a built-in route or an external https address, with an optional icon that only the default design's header menu draws. A link to an unpublished page is hidden.`,
  version: 2,
  kinds: ['block'],
  schema: z.object({
    label: builderField.requiredText(100),
    icon: builderField.icon().optional(),
    page: z.string().min(1).max(50).optional(),
    contentPage: z.string().min(1).max(255).regex(/^[-a-zA-Z0-9_]+$/).optional(),
    route: z.enum(NAVIGATION_ROUTES).optional(),
    href: builderField.httpsUrl().optional(),
  })
    .refine(link => [link.page, link.contentPage, link.route, link.href].filter(target => target !== undefined).length === 1, { message: 'needs exactly one target' })
    // Stated in the catalogue too, so Django refuses a link with none or two targets on save.
    .meta({ oneOf: [{ required: ['page'] }, { required: ['contentPage'] }, { required: ['route'] }, { required: ['href'] }] }),
  upgrade: { 1: upgradeIconSetting },
  translatable: ['/label'],
  refs: { '/page': 'page', '/contentPage': 'contentPage' },
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: { route: '/' } }],
  editor: { title: ['label'] },
})
