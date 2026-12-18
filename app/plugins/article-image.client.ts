/**
 * A tap on an image in an article opens it large (storefront#668). Article
 * bodies are static `v-html` that is never hydrated, so one listener on the
 * document serves every design's prose container (`.article`, webside's
 * `.blog-article`, ekfyseosfyteias's `.fy-prose`), as
 * `embed-facade.client.ts` does. An image inside a link follows the link.
 * Not on the page editor's canvas, where a click selects the section.
 */
export default defineNuxtPlugin(() => {
  if (useBuilderSurface() === 'canvas') return

  const { getDefaultConfig } = useHtmlContent()
  const viewer = useOverlay().create(defineAsyncComponent(() => import('~/components/Article/ImageViewer.vue')))

  useEventListener(document, 'click', ({ target }) => {
    if (!(target instanceof HTMLImageElement) || target.closest('a')) return
    if (!target.closest('.article, .blog-article, .fy-prose') || !target.src) return

    const config = { ...defaultHtmlImageConfig, ...getDefaultConfig() }
    const base = new URL(config.mediaStreamPath, config.mediaStreamOrigin || window.location.origin).href
    // `transformImgTag` sized the image for the column: ask for a wider rendition of the same file.
    const path = mediaStreamSourcePath(target.src, base)
    const src = path
      ? buildMediaStreamUrl(path, config, { width: 1200, fit: 'inside' })
      : target.currentSrc || target.src
    viewer.open({ src, alt: target.alt })
  })
})
