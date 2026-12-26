import type { NuxtApp } from '#app'
import type { FetchError } from 'ofetch'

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
 * store's own pages, unless the visitor came to one from a share link in the
 * same visit: what the link drew stays.
 */
export function useBuilderCanvasPreview() {
  return useState<BuilderPreviewResponse | null>(BUILDER_CANVAS_PREVIEW_STATE, () => null)
}

/** Per-app key of the share preview the route middleware just settled for the upcoming page render. */
const sharePreviewFromMiddleware = new WeakMap<NuxtApp, string>()

/**
 * Reads a share link's preview (`GET /api/builder/shared/<token>?page=<page>`)
 * into `useBuilderCanvasPreview()` so the layout's `useNavigation()` sees the
 * preview's menus before it renders on the server and when it hydrates in the
 * browser. Called from the share page's route middleware (before the layout
 * draws) and read back by the page itself without issuing a second request
 * (even when the link answered 4xx/5xx).
 */
export async function useBuilderSharePreview(
  token: string,
  page: string,
  locale: string,
  { fromMiddleware = false }: { fromMiddleware?: boolean } = {},
) {
  const nuxtApp = useNuxtApp()
  const key = `builder-share-${token}-${page}-${locale}`
  if (!fromMiddleware && sharePreviewFromMiddleware.get(nuxtApp) === key) {
    sharePreviewFromMiddleware.delete(nuxtApp)
    const existing = nuxtApp._asyncData[key]
    if (existing) {
      useBuilderCanvasPreview().value = (existing.data.value as BuilderPreviewResponse | undefined) ?? null
      return {
        data: existing.data as Ref<BuilderPreviewResponse | undefined>,
        error: existing.error as Ref<FetchError | undefined>,
      }
    }
  }
  const { data, error } = await useApi<BuilderPreviewResponse>(`/api/builder/shared/${encodeURIComponent(token)}`, {
    key,
    query: { [BUILDER_SHARE_PAGE_QUERY]: page },
    headers: { 'X-Language': locale },
    dedupe: 'defer',
    transform: (preview) => {
      keepIconDrawings(nuxtApp, ...previewIconDrawings(preview))
      return preview
    },
  })
  useBuilderCanvasPreview().value = data.value ?? null
  if (fromMiddleware) sharePreviewFromMiddleware.set(nuxtApp, key)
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
