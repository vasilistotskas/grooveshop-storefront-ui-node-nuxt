import * as z from 'zod'

/** The header menu: a flat list of links. */
export default defineBlock({
  type: 'header_menu',
  purpose: `The header menu, a flat row of links across the top of the store's pages, except checkout and sign-in, which have their own header. It belongs to the header group.`,
  version: 1,
  kinds: ['section'],
  schema: z.object({}),
  groups: ['header'],
  children: { allowed: ['nav_link'], maxDepth: 1 },
  childList: { nav_link: 'links' },
  presets: [{ id: BUILDER_DEFAULT_PRESET, blocks: Array.from({ length: 3 }, () => ({ type: 'nav_link' })) }],
  editor: { category: 'navigation' },
})
