/**
 * An image in an article opens large (storefront#668). Article bodies are
 * static `v-html` that is never hydrated, so one listener on the document
 * serves every design, as `embed-facade.client.ts` does. The images that
 * open are the ones the sanitiser made buttons of (`markZoomableImages`,
 * `ZOOMABLE_IMAGE` in `shared/utils/html.ts`, through
 * `useHtmlContent().sanitizeArticle`): focusable and named, so a click,
 * Enter or Space opens them. An image inside a link follows the link.
 * Not on the page editor's canvas, where a click selects the section.
 */
export default defineNuxtPlugin(() => {
  if (useBuilderSurface() === 'canvas') return

  const { getDefaultConfig } = useHtmlContent()
  const viewer = useOverlay().create(defineAsyncComponent(() => import('~/components/Article/ImageViewer.vue')))

  const zoomable = (target: EventTarget | null): HTMLImageElement | null =>
    target instanceof HTMLImageElement && target.matches(ZOOMABLE_IMAGE) && target.src && !target.closest('a')
      ? target
      : null

  const open = (image: HTMLImageElement) => {
    const config = { ...defaultHtmlImageConfig, ...getDefaultConfig() }
    const base = new URL(config.mediaStreamPath, config.mediaStreamOrigin || window.location.origin).href
    // `transformImgTag` sized the image for the column: ask for a wider rendition of the same file.
    const path = mediaStreamSourcePath(image.src, base)
    const src = path
      ? buildMediaStreamUrl(path, config, { width: 1200, fit: 'inside' })
      : image.currentSrc || image.src
    viewer.open({ src, alt: image.alt })
  }

  useEventListener(document, 'click', ({ target }) => {
    const image = zoomable(target)
    if (image) open(image)
  })
  // A role="button" answers Enter and Space as a native button does; Space
  // would scroll the page otherwise.
  useEventListener(document, 'keydown', (event) => {
    const image = event.key === 'Enter' || event.key === ' ' ? zoomable(event.target) : null
    if (!image) return
    event.preventDefault()
    open(image)
  })
})
