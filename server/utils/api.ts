import { defineCachedFunction } from 'nitropack/runtime'
import { withQuery } from 'ufo'
import type { SupportedLocale } from '~~/i18n/locales'
import { hashedCacheKey } from './cacheKey'

export function getMimeType(filePath: string): string {
  const extension = filePath.split('.').pop()?.toLowerCase()
  switch (extension) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg'
    case 'png':
      return 'image/png'
    case 'gif':
      return 'image/gif'
    case 'webp':
      return 'image/webp'
    case 'avif':
      return 'image/avif'
    default:
      return 'application/octet-stream'
  }
}

/**
 * Re-anchor a DRF `links.next` URL onto the origin the FIRST page was
 * fetched from. Django builds `next` absolutely from X-Forwarded-Host —
 * under per-tenant host inversion that is the tenant's STOREFRONT
 * domain, which does not serve `/api/v1/**` (Nuxt answers there — 404
 * in production, and on staging the hop dies on the ingress basic-auth
 * with a plain-text 401). Only the path + query of `next` are
 * trustworthy; the origin must stay the internal base URL.
 */
function rebaseNextLink(next: string, baseUrl: string): string {
  try {
    const nextUrl = new URL(next)
    const base = new URL(baseUrl)
    return `${base.origin}${nextUrl.pathname}${nextUrl.search}`
  }
  catch {
    return next
  }
}

/**
 * Every record of a list of Django, read page by page at the largest size it
 * serves. Of each only what `keep` makes of it: a product with its texts is
 * about 5 kB, so whole records of 10,000 are 50 MB in memory and in the cache.
 * Never a part of the list: one with more records than a sitemap file may have
 * addresses is logged and thrown, as a read that failed is, so its caller
 * cannot take what it got for all there is, and a list whose `next` never ends
 * is not read for ever.
 */
export async function readEveryRecord<T, Kept>(
  source: Parameters<typeof backendFetchFor>[0],
  url: string,
  keep: (record: T) => Kept,
): Promise<Kept[]> {
  const backendFetch = backendFetchFor(source)
  const records: Kept[] = []
  let address: string | undefined = withQuery(url, { pageSize: DATA_MAX_PAGE_SIZE })
  for (let page = 0; address; page++) {
    if (page >= SITEMAP_MAX_ADDRESSES / DATA_MAX_PAGE_SIZE) {
      log.error({ tag: 'list-too-long', message: 'A list has more records than are read, and none of them is used', host: source.tenantHost, url, max: SITEMAP_MAX_ADDRESSES })
      throw new Error(`More than ${SITEMAP_MAX_ADDRESSES} records at ${url}`)
    }
    const { results, links }: Pagination<T> = await backendFetch<Pagination<T>>(address, { method: 'GET' })
    if (results) records.push(...results.map(record => keep(record)))
    address = links?.next ? rebaseNextLink(links.next, url) : undefined
  }
  return records
}

/**
 * Creates a cached fetcher for paginated data.
 *
 * Django resolves the tenant from X-Forwarded-Host and answers in the
 * X-Language it is sent, so the same URL returns different data per tenant
 * and per language. Callers pass the request host and the request locale
 * (`requestLocale(event)`); both are sent upstream AND keyed on, so cache
 * entries bleed neither across tenants nor across languages. The locale
 * is its own `:`-delimited segment, after the host, so a store-scoped
 * purge (`cacheKeyBelongsToHost`, `functions` family) still matches.
 *
 * @param name - The unique name for the cache entry.
 * @param maxAge - The maximum age (in seconds) for the cached data.
 * @param options.swr - Whether an expired entry is served as it is while
 *   it refreshes (Nitro's `swr`, with no age limit and no storage TTL), or
 *   read again first. Stale-serving keeps the last good data through a
 *   Django outage; reading again keeps what is served no older than
 *   `maxAge`. The caller decides which matters more.
 * @param options.keep - What the caller uses of a record, read in `locale`:
 *   nothing else of it is cached.
 * @returns A cached function that reads every record of the list (`readEveryRecord`).
 */
export function createCachedFetcher<T, Kept>(
  name: string,
  maxAge: number,
  options: { swr: boolean, keep: (record: T, locale: SupportedLocale) => Kept },
): (tenantKey: string, locale: SupportedLocale, url: string) => Promise<Kept[]> {
  return defineCachedFunction(
    async (tenantKey: string, locale: SupportedLocale, url: string): Promise<Kept[]> => {
      // Forward the caller's storefront host as X-Forwarded-Host so
      // Django's TenantMainMiddleware resolves the right schema. Without
      // it the fetch falls back to the public schema and every tenant's
      // sitemap/RSS would be built from public-schema data (then cached
      // under the tenant key, so the wrong data sticks). The tenantKey
      // IS the store's host (callers pass requestTenantHost(event)).
      return await readEveryRecord({ tenantHost: tenantKey, locale }, url, (record: T) => options.keep(record, locale))
    },
    {
      maxAge,
      name,
      swr: options.swr,
      // hashedCacheKey: nitropack escapes custom keys down to word
      // characters — without the hash suffix, punctuation-equivalent
      // tenant hosts/urls would share one cache entry (cross-tenant
      // leak). Same rationale as tenantCacheKey.
      getKey: (tenantKey: string, locale: SupportedLocale, url: string) =>
        hashedCacheKey(`${tenantKey}:${locale}:${url}`),
    },
  )
}
