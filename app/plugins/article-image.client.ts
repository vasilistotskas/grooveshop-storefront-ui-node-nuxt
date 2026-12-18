// The three designs render static, never-hydrated HTML in different prose containers.
export default defineNuxtPlugin(() => {
  const { getDefaultConfig } = useHtmlContent()
  const viewer = useOverlay().create(defineAsyncComponent(() => import('~/components/Article/ImageViewer.vue')))

  useEventListener(document, 'click', ({ target }) => {
    if (!(target instanceof HTMLImageElement) || target.closest('a')) return
    if (!target.closest('.article, .blog-article, .fy-prose') || !target.src) return

    const config = { ...defaultHtmlImageConfig, ...getDefaultConfig() }
    const base = new URL(config.mediaStreamPath, config.mediaStreamOrigin || window.location.origin)
    // transformImgTag has already sized the source for the column. Remove the
    // service's seven variant segments before requesting the uncropped image.
    const path = target.src.startsWith(`${base.href}/`)
      ? target.src.slice(base.href.length).match(/^(.+)\/\d+\/\d+(?:\/[^/]+){5}$/)?.[1]
      : undefined
    const src = path
      ? buildMediaStreamUrl(path, config, { width: 1200, fit: 'inside' })
      : target.currentSrc || target.src
    viewer.open({ src, alt: target.alt })
  })
})
