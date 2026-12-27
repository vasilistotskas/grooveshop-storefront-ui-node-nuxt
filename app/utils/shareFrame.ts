/**
 * Keeps a share link's page in the frame an AI app shows it in: a press on a
 * link to the store does nothing there, since the store's pages refuse to be
 * framed (`builderFraming`) and the browser would put its own error in the
 * preview's place. It listens from the page's first script on, because until the
 * app has taken a link over a press on it is the browser's own; what goes there
 * without a link (a search) `0.share-preview.global.ts` stops. A link to another
 * page of the link, to another site or to a tab of its own works as ever.
 *
 * It travels as its own source (`app/plugins/builder-share-head.ts`), so it uses
 * nothing from outside itself, and reaches the page through `globalThis` alone,
 * as `guardPrivatePreview` does and for its reasons.
 */
export function keepShareFrame(shareRoute: string): void {
  const page = globalThis
  if (Object.is(page.top, page)) return
  page.document.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]')
    if (!link || (link.target && link.target !== '_self') || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (link.origin === page.location.origin && !link.pathname.includes(`${shareRoute}/`)) event.preventDefault()
  }, true)
}
