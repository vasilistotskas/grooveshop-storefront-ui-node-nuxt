import { FetchError } from 'ofetch'
import { getRouterParams, useRuntimeConfig } from 'nuxt/server'

export default defineCachedRoute(async (event): Promise<ContentPageResponse> => {
  const config = useRuntimeConfig()
  try {
    const params = await parseRouterParams(
      event,
      zRetrieveContentPagePath,
    )
    // useBackendFetch: ContentPage rows are per-tenant — a raw $fetch
    // carries no X-Forwarded-Host, Django would resolve the public
    // schema and every tenant would get a 404 (same reasoning as
    // builder/pages/[pageKey].get.ts).
    const response = await useBackendFetch(event)(
      `${config.apiBaseUrl}/content-page/${params.slug}`,
      { method: 'GET' },
    )
    // The cast: the zod plugin marks Django's read-only `translatedLocales`
    // array `.readonly()` where the type marks the property, so the two
    // generated artifacts differ structurally on it (as in rss.xml.get.ts).
    return { page: await parseDataAs(response, zRetrieveContentPageResponse) as ContentPageDetail }
  }
  catch (error) {
    // Django's 404 is "no published page at this slug" — the normal
    // state for every legal page a merchant has not written, which
    // ``useLegalPage`` probes for on every render. It is data, not a
    // fault: return the absent state so the SWR cache stores it (a
    // thrown error is never cached, so each SSR of /terms-of-use,
    // /privacy-policy and /cookies-policy cost a Django round-trip)
    // and so the request log stops carrying a warning plus stack trace
    // per render. Every other failure — 5xx, network, schema mismatch
    // — still propagates, so /info/[slug] can tell a missing page apart
    // from an outage. See shared/types/contentPage.ts.
    if (error instanceof FetchError && error.status === 404) {
      return { page: null }
    }
    return handleError(event, error)
  }
}, {
  name: 'ContentPageDetailViewSet',
  maxAge: 60 * 10,
  staleMaxAge: 60 * 60 * 2,
  swr: true,
  // `?fresh=1` reads a checkout legal text (`zCheckoutLegalDocumentEnum`)
  // from Django past the cache: the checkout asks it for one whose version
  // may have moved since it was read (`useCheckoutLegalTexts`), and the
  // cached copy, served for up to ten minutes and then stale while it
  // revalidates, may still be the old one. A bypassed read is neither
  // looked up nor stored (nitropack `defineCachedFunction`), where
  // `shouldInvalidateCache` would answer this very request the stale entry
  // under `swr`. Any other slug ignores the flag, so no visitor can make
  // every page a Django round-trip. What keeps the cached copy, which the
  // legal routes' links show, current is Django's `page_config` purge,
  // about ten seconds after an edit.
  shouldBypassCache: event =>
    event.url.searchParams.get('fresh') === '1'
    && zCheckoutLegalDocumentEnum.safeParse(getRouterParams(event, { decode: true }).slug).success,
  getKey: (event) => {
    const params = getRouterParams(event, { decode: true })
    return tenantCacheKey(event, `content-page:${params.slug}`)
  },
})
