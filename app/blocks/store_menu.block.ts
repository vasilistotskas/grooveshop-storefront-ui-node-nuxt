import * as z from 'zod'

/** The `store_menu` element: a menu the store keeps already, drawn in a page too. It holds no links of its own, so a menu is changed in one place. */
export default defineBlock({
  type: 'store_menu',
  purpose: `The links of a menu the store has already, the header's or the footer's, inside a page: in a row or one under the other. Use it on a landing page or a page for a wrong address; to choose the links by hand, use a page_list of links.`,
  version: 1,
  kinds: ['block'],
  schema: z.object({
    /** Left out, the header's. */
    menu: z.enum(['footer']).optional(),
    /** Left out, in a row. */
    orientation: z.enum(['vertical']).optional(),
  }),
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
})
