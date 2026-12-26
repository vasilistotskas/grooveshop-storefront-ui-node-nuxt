import type { FetchContext } from 'ofetch'
import type { $Fetch, NuxtApp } from '#app'

type OnRequest = (context: FetchContext) => void | Promise<void>

/**
 * The app fetchers' hooks (`apiRequestHooks`), then the caller's own
 * `onRequest` hooks. Every
 * fetcher here REPLACES a caller's `onRequest` with this list (override
 * mode, or an options spread), so the caller's are merged in rather
 * than silently dropped.
 */
function withApiHooks(nuxtApp: NuxtApp, callerHooks: unknown) {
  return [
    ...apiRequestHooks(nuxtApp),
    ...(callerHooks ? [callerHooks as OnRequest | OnRequest[]].flat() : []),
  ]
}

/** The fetcher that answers a private page's preview from its samples while the server draws it (`app/plugins/api.ts`), in place of the visitor's own request; nothing on any other page. */
function sampleFetcher(nuxtApp: NuxtApp): { $fetch?: $Fetch } {
  const { $privatePreviewFetch } = nuxtApp
  return $privatePreviewFetch ? { $fetch: $privatePreviewFetch } : {}
}

/**
 * `useFetch` for the storefront's own `/api`, stating the page's locale
 * (see `apiRequestHooks` in app/utils/api.ts). On the server a key is
 * fetched once per render however many readers it has
 * (`serverRenderCachedData`).
 *
 * The hook is added as an `onRequest` option rather than by handing
 * `useFetch` the `$api` instance: an explicit `$fetch` option makes
 * `useFetch` skip `useRequestFetch()` during SSR, which is what forwards
 * the visitor's cookies to a local `/api` route (nuxt v4.5.2
 * `app/composables/fetch.ts`: `if (import.meta.server &&
 * !fetchOptions.$fetch)`). Override mode, with the function signature,
 * so `useNuxtApp()` runs at the call site
 * (https://nuxt.com/docs/4.x/api/composables/create-use-fetch).
 */
export const useApi = createUseFetch(callerOptions => ({
  ...serverRenderCachedData(callerOptions),
  ...sampleFetcher(useNuxtApp()),
  onRequest: withApiHooks(useNuxtApp(), callerOptions.onRequest),
}))

/** `useLazyFetch` for the storefront's own `/api`. See {@link useApi}. */
export const useLazyApi = createUseFetch(callerOptions => ({
  ...serverRenderCachedData(callerOptions),
  lazy: true,
  ...sampleFetcher(useNuxtApp()),
  onRequest: withApiHooks(useNuxtApp(), callerOptions.onRequest),
}))

/**
 * `useRequestFetch()` for the storefront's own `/api`, stating the
 * page's locale.
 *
 * Kept for what `useRequestFetch` does and `$api` does not: during SSR
 * it forwards the visitor's request headers (host, cookies) to the local
 * route. Call it in setup scope, like `useRequestFetch`.
 */
export function useRequestApi(): $Fetch {
  const nuxtApp = useNuxtApp()
  const requestFetch = nuxtApp.$privatePreviewFetch ?? useRequestFetch()
  return ((...[request, options]: Parameters<$Fetch>) =>
    requestFetch(request, {
      ...options,
      onRequest: withApiHooks(nuxtApp, options?.onRequest),
    })) as $Fetch
}
