import type { $Fetch } from '#app'

type Fetchers = {
  api: $Fetch
  /** On a private page's preview, while the server draws it. */
  privatePreviewFetch: $Fetch | undefined
}

/**
 * Provides `$api`: the `$fetch` instance for the storefront's own `/api`,
 * which states the page's locale on every request and keeps the
 * browser's HTTP cache out of it (`apiRequestHooks` in app/utils/api.ts).
 *
 * Nuxt's recipe for a customised fetcher — `$fetch` is intentionally not
 * globally configurable (https://nuxt.com/docs/4.x/guide/recipes/custom-usefetch).
 * `enforce: 'pre'` so it is provided before any plugin whose stores call
 * `$api` during bootstrap.
 *
 * On a private page's preview (`usePrivatePreview`) the app's fetchers answer
 * from a table of samples, before anything has asked: on the server through
 * `$privatePreviewFetch`, which the others take too (`app/composables/useApi.ts`),
 * in the browser through `window.fetch`, which they all end in.
 */
export default defineNuxtPlugin({
  name: 'api',
  enforce: 'pre',
  dependsOn: ['builder-surface'],
  // Named, since the app's own type is made of what this answers.
  async setup(nuxtApp): Promise<{ provide: Fetchers }> {
    const fetchers = (base: $Fetch, privatePreviewFetch?: $Fetch): { provide: Fetchers } => ({
      provide: { api: base.create({ onRequest: apiRequestHooks(nuxtApp) }) as $Fetch, privatePreviewFetch },
    })

    const previewed = usePrivatePreview()
    if (!previewed) return fetchers($fetch as $Fetch)
    if (import.meta.server) {
      const { drawPrivatePreview } = await import('~/private-preview/server')
      const answers = await nuxtApp.runWithContext(() => drawPrivatePreview(previewed))
      return fetchers(answers, answers)
    }
    const { openPrivatePreview } = await import('~/private-preview/browser')
    nuxtApp.runWithContext(() => openPrivatePreview(nuxtApp, previewed))
    return fetchers($fetch as $Fetch)
  },
})
