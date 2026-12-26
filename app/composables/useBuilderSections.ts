/**
 * A page of the store as its published release has it: its sections, ready
 * for `PageSectionRenderer`. For bands under or around a page's own content (an
 * article's, a product's), whose head is that page's; a page that LEADS its
 * route takes its SEO copy too (`useBuilderPage`).
 *
 * `page` is `null` when the store has not built the page (the route answers
 * `{ page: null }` for that, which is not an error); a backend outage sets
 * `error` instead. Callers that must tell a page that does not exist from
 * one that cannot be fetched read both. A page that goes on without its
 * sections, or without what one of them shows, because a read failed is a
 * fallback, and no cache keeps it (`markDegradedRender`): one failed read
 * left them off for as long as the page was cached.
 *
 * `await` is load-bearing, not stylistic. On the server Nuxt registers
 * useFetch's promise with `onServerPrefetch` and lets setup continue
 * synchronously (see nuxt/dist/app/composables/asyncData.js): it is awaited
 * before RENDER, not before the next statement. Callers that branch on
 * `page` or `error` right after the call would read `null` on every server
 * render. Awaiting suspends setup the way every other data-driven page in
 * `app/pages/**` does. `hold: false` is for the one page that must not wait
 * in the browser, the one that says an address is not there: it is drawn at
 * once and takes its sections when they come.
 *
 * `within` is how long, in milliseconds, a page that has a look of its own
 * without its document waits for it, on the server as in the browser: past it
 * the read has failed, and the page stays as it is without.
 *
 * `browserWithin` is for a page that is somebody's own (the checkout, the
 * account): its sections stand below its working part, which nothing of the
 * store may hold up. The server does not ask for them; the browser does, once
 * the page is there, and goes on without them when they have not come in that
 * many milliseconds, so that none pushes in under a visitor who is reading.
 */
export async function useBuilderSections(pageKey: string, { hold = true, within, browserWithin }: { hold?: boolean, within?: number, browserWithin?: number } = {}) {
  // The page's props are resolved per language by Django, so the language
  // has to travel with the request AND be part of the payload key, or /en
  // reuses the Greek copy cached under a language-less key. `useI18n()`, not
  // `useNuxtApp().$i18n`: every caller is a component's `setup()`, where the
  // composable is valid, and `$i18n` can be undefined there (the module
  // injects it from its own setup plugin).
  const { locale } = useI18n({ useScope: 'global' })
  // The PAGE's event: the read below is a request of its own on the server,
  // so a mark set in its route would never reach the page's caches.
  const event = useRequestEvent()
  const nuxtApp = useNuxtApp()
  const request = useApi<BuilderPageResponse>(
    `/api/builder/pages/${pageKey}`,
    {
      key: () => `${BUILDER_PAGE_DATA}${pageKey}-${locale.value}`,
      transform: (answer) => {
        keepIconDrawings(nuxtApp, answer.page?.icons)
        return answer
      },
      ...(within !== undefined && { timeout: within }),
      ...(browserWithin !== undefined && { server: false, timeout: browserWithin }),
    },
  )
  // On the editor's preview, and on a share link, the page is the one being edited (or shared), once the
  // preview has drawn it (`useBuilderCanvasPreview`). Until then it is the
  // published page, or an empty one: a page the store has not published
  // yet is still drawn there, never answered as a 404.
  const preview = useBuilderCanvasPreview()
  const surface = useBuilderSurface()
  const canvas = surface === 'canvas' || surface === 'share'
  const page = computed<BuilderPage | null>(() => canvas
    ? builderCanvasPage(preview.value, pageKey) ?? request.data.value?.page ?? { sections: [] }
    : request.data.value?.page ?? null)
  const sections = computed(() => page.value?.sections ?? [])

  // Before the wait: what is provided after one is lost where several reads are waited for together.
  providePageSections(() => sections.value)
  // The band inside an article leads no page, so where the trail stands is not its to say.
  const trail = providePageTrail(() => page.value, pageKey !== 'blog-post-middle')

  const { data, status, error } = hold && browserWithin === undefined ? await request : request
  if (event && (error.value || data.value?.page?.readFailed)) markDegradedRender(event)

  return { page, sections, trail, status, error }
}
