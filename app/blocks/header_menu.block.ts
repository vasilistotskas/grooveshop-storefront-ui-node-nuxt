import * as z from 'zod'

/**
 * The store's header, the working part of the header group (`groupAnchor`): its
 * links, and around them what each design draws there. The logo, the menu, the
 * search, the account and the cart are no settings: without one of them a
 * shopper has no way to a page the store has. What a design has in another
 * place too may be left out, a setting absent while it shows, and a header that
 * follows the page may scroll away with it.
 */
export default defineBlock({
  type: 'header_menu',
  purpose: `The store's header, at the top of its pages, except checkout and sign-in, which have their own: a flat row of links, with the logo, search, account and cart around them. The header group holds it exactly once and always shown; it can be moved among the group's other sections, never hidden or removed. The logo, the menu, the search, the account and the cart are always in it; settings leave out the favourites, the language and the colour mode controls (the footer shows the last two whenever the header does not), and choose whether it follows the page as it scrolls. With no links it shows the standard ones.`,
  version: 1,
  kinds: ['section'],
  schema: z.object({
    hideFavourites: builderField.boolean().optional(),
    hideLanguages: builderField.boolean().optional(),
    hideColorMode: builderField.boolean().optional(),
    scrollsAway: builderField.boolean().optional(),
  }),
  groups: ['header'],
  children: { allowed: ['nav_link'], maxDepth: 1 },
  childList: { nav_link: 'links' },
  presets: [{ id: BUILDER_DEFAULT_PRESET, blocks: Array.from({ length: 3 }, () => ({ type: 'nav_link' })) }],
  editor: {
    category: 'navigation',
    // webside's header is the one place of its language and, on a desktop, of its colour mode; ekfyseosfyteias's has nothing it could spare.
    designSettings: { webside: ['hideFavourites', 'scrollsAway'], ekfyseosfyteias: [] },
  },
})
