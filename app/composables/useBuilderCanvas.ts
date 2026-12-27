/** The page builder surface this page is (`app/plugins/builder-surface.ts`), or `null` for a page of the store. */
export function useBuilderSurface(): BuilderSurface | null {
  return useNuxtApp().$builderSurface
}

/** The private page this one previews on sample data, with no visitor behind it (`PRIVATE_PAGES`), or `null` for any other page. */
export function usePrivatePreview(): PrivatePageKey | null {
  return useNuxtApp().$privatePreview
}

/** The requests a private page's preview had no answer for (`app/private-preview/requests.ts`): the server's come with the page, for the browser to tell the editor. */
export function usePrivatePreviewRefused() {
  return useState<string[]>('private-preview-refused', () => [])
}

/**
 * What the editor's preview or a share link draws in place of the published
 * store: its working copies as `POST /api/builder/preview` or
 * `GET /api/builder/shared/<token>` answers them, set by the canvas bridge
 * (`app/builder/canvas/bridge.ts`) or the share page's route middleware
 * (`app/pages/_builder-preview/[token].vue`) and read by the two seams that
 * draw builder content, `useBuilderPage` and `useNavigation`. `null` on the
 * store's own pages: a share link is a document of its own
 * (`app/middleware/0.share-preview.global.ts`).
 */
export function useBuilderCanvasPreview() {
  return useState<BuilderPreviewResponse | null>(BUILDER_CANVAS_PREVIEW_STATE, () => null)
}

/** The request for a share link's page, the same for whoever makes it: Nuxt keeps one answer for one key. */
function sharePreviewRequest(token: string, page: string, locale: string) {
  const nuxtApp = useNuxtApp()
  return {
    url: `/api/builder/shared/${encodeURIComponent(token)}`,
    options: {
      key: `builder-share-${token}-${page}-${locale}`,
      query: { [BUILDER_SHARE_PAGE_QUERY]: page },
      headers: { 'X-Language': locale },
      dedupe: 'defer' as const,
      transform: (preview: BuilderPreviewResponse) => {
        keepIconDrawings(nuxtApp, ...previewIconDrawings(preview))
        return preview
      },
    },
  }
}

/**
 * Asks for what a share link shows (`GET /api/builder/shared/<token>?page=<page>`)
 * and puts it where the page and its menus are drawn from
 * (`useBuilderCanvasPreview`). The share page's route middleware calls it, so
 * the layout's `useNavigation()` has the draft's menus before it draws, on the
 * server and as the browser takes the page over.
 */
export async function loadBuilderSharePreview(token: string, page: string, locale: string): Promise<void> {
  const shown = useBuilderCanvasPreview()
  const { url, options } = sharePreviewRequest(token, page, locale)
  const { data } = await useApi<BuilderPreviewResponse>(url, options)
  shown.value = data.value ?? null
}

/** The answer `loadBuilderSharePreview` got, a refusal too, for the page: a second reader of its key that asks for nothing. */
export function useBuilderSharePreview(token: string, page: string, locale: string) {
  const { url, options } = sharePreviewRequest(token, page, locale)
  const { data, error } = useApi<BuilderPreviewResponse>(url, { ...options, immediate: false })
  return { data, error }
}

/**
 * The node picked in the editor, as the canvas bridge was told it: what shows
 * one of its parts at a time (tabs) opens the one that holds it. A new object
 * for every pick, so the same node picked once more is told too. Read on the
 * canvas only.
 */
export function useBuilderCanvasSelection() {
  return useState<{ node: string } | null>(BUILDER_CANVAS_SELECTION_STATE, () => null)
}

/**
 * The preview of the page of `pageKey`, when the canvas draws one: the
 * store's own page of that key first, then the template, as Django serves
 * a key that is both (`src/builder/published.py: _page_document_key`).
 */
export function builderCanvasPage(preview: BuilderPreviewResponse | null, pageKey: string): BuilderPage | undefined {
  if (!preview) return undefined
  return preview.pages[builderDocumentKey('page', pageKey)] ?? preview.pages[builderDocumentKey('template', pageKey)]
}
