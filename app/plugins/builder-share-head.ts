/**
 * A share-preview link names its address to nobody: the path carries the
 * link's token. The canonical, the hreflang alternates and `og:url` are
 * taken out of the head (`hideAddressTags`) whatever produced them, and the
 * page a link leads to is told the store's origin alone as where the visitor
 * came from: the header every page has (`strict-origin-when-cross-origin`)
 * tells a page of the same store the whole address, and what counts visits
 * there reads it. Not `no-referrer`, which makes the `Origin` of the page's own
 * requests `null`. The page is noindex either way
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
    useHead({ meta: [{ name: 'referrer', content: 'strict-origin' }] })
    // Before every other script of the head, whatever registers it.
    if (import.meta.server) useHead({ script: [{ innerHTML: `(${keepShareFrame.toString()})(${JSON.stringify(BUILDER_SHARE_ROUTE)})`, tagPriority: -1000 }] })
  },
})
