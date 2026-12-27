/**
 * A share-preview link names its address to nobody: the path carries the
 * link's token. The canonical, the hreflang alternates and `og:url` are
 * taken out of the head (`hideAddressTags`) whatever produced them; the page a
 * link leads to is told the store's origin alone, as from every page
 * (`strict-origin`, `nuxt.config.ts`). The page is noindex either way
 * (`app/pages/_builder-preview/[token].vue`).
 *
 * Its first script keeps the page in a frame that shows it (`keepShareFrame`).
 *
 * Only on that surface, so no store page pays for it.
 */
export default defineNuxtPlugin({
  name: 'builder-share-head',
  setup() {
    if (useBuilderSurface() !== 'share') return
    hideAddressTags(injectHead())
    useFirstScript(keepShareFrame, BUILDER_SHARE_ROUTE)
  },
})
