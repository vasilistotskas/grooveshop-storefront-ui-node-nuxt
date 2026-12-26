import * as z from 'zod'

/** The mobile menu: a flat list of links. A store without one shows on a phone its header menu, or the phone menu its design has of its own (`phoneMenuFollowsHeader`). */
export default defineBlock({
  type: 'mobile_menu',
  purpose: 'The mobile menu, a flat list of links shown on a phone. Without one a phone shows the links of the header menu or, in a design whose phone menu has links of its own, those. It belongs to the mobile group.',
  version: 1,
  kinds: ['section'],
  schema: z.object({}),
  groups: ['mobile'],
  children: { allowed: ['nav_link'], maxDepth: 1 },
  childList: { nav_link: 'links' },
  presets: [{ id: BUILDER_DEFAULT_PRESET, blocks: Array.from({ length: 3 }, () => ({ type: 'nav_link' })) }],
  editor: { category: 'navigation' },
})
