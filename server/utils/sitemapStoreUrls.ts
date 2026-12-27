import { DEFAULT_LOCALE, LOCALE_PROPERTIES, SUPPORTED_LOCALES } from '~~/i18n/locales'
import type { SupportedLocale } from '~~/i18n/locales'
import { useRuntimeConfig } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'

/**
 * The store's own sitemap URLs: its blog posts and categories, products
 * and categories, content pages and custom pages.
 * `server/plugins/sitemap-store-urls.ts` adds them to the sitemap as an
 * in-process source, inside the `/sitemap.xml` request, so a read that
 * failed is known there (`complete: false`). As an HTTP source it was
 * lost inside @nuxtjs/sitemap, which builds the sitemap without a failed
 * source's URLs and answers 200, and the `/sitemap.xml` route rule then
 * kept that sitemap for `SITEMAP_SWR_TTL` (12 hours, and in Redis for
 * `CACHE_STORAGE_TTL_SECONDS`, 24 hours).
 */

const SITEMAP_CACHE_AGE = 60 * 60

/** The most of a description that captions a product's picture: the sitemap stays lean. */
const CAPTION_CHARACTERS = 160

/**
 * The languages a post is listed in, by this sitemap and the news sitemap: a
 * text in it, as Django says and the post's own canonical is decided, and the
 * title a search engine shows.
 */
export function listedPostLocales(post: { translatedLocales: readonly string[], translations: BlogPost['translations'] }): string[] {
  const titled = translatedLocales(post.translations, 'title')
  return post.translatedLocales.filter(locale => titled.includes(locale))
}

/** What the sitemap says of a record's page: where it is, when it changed and the languages it is listed in. */
const listed = (
  { id, slug, updatedAt }: { id: number, slug: string, updatedAt: string },
  locales: string[],
) => ({ id, slug, updatedAt, locales })

/** The picture of a product and what each language says of it. */
const listedImage = ({ mainImagePath, translations }: ProductCard) => ({
  path: mainImagePath,
  texts: Object.fromEntries(Object.entries(translations).map(([locale, translation]) => [locale, {
    title: translation?.name,
    // The description's readable text; the module XML-escapes it.
    caption: htmlToPlainText(translation?.description ?? '').slice(0, CAPTION_CHARACTERS),
  }])),
})

// Hoisted to module scope so ``defineCachedFunction`` registers each
// fetcher exactly once — calling ``createCachedFetcher`` inside the
// handler meant every sitemap request re-registered the same name
// into Nitro's cache registry (harmless, but wasteful + fragile).
// Callers pass the request host and locale for per-tenant,
// per-language cache scoping.
//
// Stale-serving (`swr: true`): `/sitemap.xml`'s route rule keeps the
// sitemap fresh for `SITEMAP_SWR_TTL` (12 hours) while Redis holds the
// entry for `CACHE_STORAGE_TTL_SECONDS` (24 hours), and a rebuild during
// a Django outage would otherwise drop the store's pages from it. Freshness
// comes from Django's purge: its `sitemap_seo` surface removes these
// entries when a post, product, category or content page changes or goes
// live.
//
// Of a record only what its entry says is kept (`keep`).
const cachedBlogPosts = createCachedFetcher(
  'sitemap:blog-posts',
  SITEMAP_CACHE_AGE,
  {
    swr: true,
    keep: (post: BlogPost) => {
      const locales = listedPostLocales(post)
      // With no title where its text is, it is listed where the text is: that is the address its page calls canonical.
      return listed(post, locales.length ? locales : [...post.translatedLocales])
    },
  },
)
const cachedBlogCategories = createCachedFetcher(
  'sitemap:blog-categories',
  SITEMAP_CACHE_AGE,
  { swr: true, keep: (category: BlogCategory) => listed(category, translatedLocales(category.translations, 'name')) },
)
export const cachedSitemapProducts = createCachedFetcher(
  'sitemap:products',
  SITEMAP_CACHE_AGE,
  {
    swr: true,
    keep: (product: ProductCard) => ({
      ...listed(product, translatedLocales(product.translations, 'name')),
      image: product.mainImagePath ? listedImage(product) : undefined,
    }),
  },
)
const cachedProductCategories = createCachedFetcher(
  'sitemap:product-categories',
  SITEMAP_CACHE_AGE,
  { swr: true, keep: (category: ProductCategory) => listed(category, translatedLocales(category.translations, 'name')) },
)
// Published ContentPages — the merchant's own policy pages. These were
// the one indexable surface the sitemap never listed: static routes come
// from the build-time route manifest and dynamic ones from the fetchers
// above, and `/info/<slug>` is neither, so a merchant could publish a
// returns policy and Google would never be told it exists.
const cachedContentPages = createCachedFetcher(
  'sitemap:content-pages',
  SITEMAP_CACHE_AGE,
  { swr: true, keep: ({ slug, updatedAt, translatedLocales }: ContentPage) => ({ slug, updatedAt, locales: translatedLocales }) },
)

export interface StoreSitemapUrls {
  urls: ReturnType<typeof asSitemapUrl>[]
  /** False when a read failed and its URLs are missing from `urls`. */
  complete: boolean
}

type StoreSitemapEntry = Exclude<Parameters<typeof asSitemapUrl>[0], string>

export async function storeSitemapUrls(event: RequestEvent): Promise<StoreSitemapUrls> {
  const config = useRuntimeConfig()
  const host = requestTenantHost(event)
  const locale = requestLocale(event)

  // The store `0.tenant.ts` already looked up for this request
  // (`requestTenantResult` memoises it). None (404, no host) falls back
  // to the platform-wide behaviour below.
  const tenant = (await requestTenantResult(event)).config

  // Use the tenant's primary domain for public URLs so the sitemap reflects
  // the requesting tenant (not the single NUXT_PUBLIC_BASE_URL build-time value).
  const tenantDomain = tenant?.primaryDomain || host
  const baseUrl = tenantDomain ? `https://${tenantDomain}` : config.public.baseUrl
  const apiBaseUrl = config.apiBaseUrl

  // Sitemap <image:loc> URLs must point at THIS tenant's own asset host,
  // not the platform media host baked into NUXT_PUBLIC_MEDIA_STREAM_PATH —
  // the path segment is fixed, only the origin is per-tenant (assetsDomain).
  // Falls back to the platform path when there's no tenant context (the
  // build/SWR case this route is normally hit in). Mirrors the RSS feed and
  // useMediaStreamBaseUrl() resolution.
  const mediaStreamBase = mediaStreamBaseUrl(tenant?.assetsDomain, config.public.mediaStreamPath as string | undefined)

  const allowed = tenantAllowedLocales(tenant)
  const served = SUPPORTED_LOCALES.filter(code => allowed.includes(code))

  const blogEnabled = storeFeatureOn(tenant, 'blog')
  // A store can hold a product model and serve no shop (an engineering
  // contractor quoting per project). Its listings and product pages 404 under
  // `app/middleware/catalogue-enabled.ts`, so they must not be
  // advertised here either.
  const catalogueEnabled = storeFeatureOn(tenant, 'catalogue')

  // Fetch all data in parallel for better performance — tenant host
  // is passed so each tenant's sitemap has its own cache entry.
  // languageCode ensures Django returns translations for the active locale.
  // Blog data is skipped entirely when the blog feature is off so disabled
  // tenants don't leak blog URL surface in the sitemap. A read that fails
  // (a cold cache during a Django outage; a warm one serves its last good
  // list), or a list too long to read whole (`readEveryRecord`), lists
  // nothing and makes the result incomplete.
  let complete = true
  const settled = <T>(read: Promise<T[]>): Promise<T[]> => read.catch((error: unknown) => {
    complete = false
    log.warn({
      tag: 'sitemap',
      message: 'Sitemap read failed; its URLs are left out',
      host,
      error: error instanceof Error ? error.message : String(error),
    })
    return []
  })
  const [
    allPosts,
    allBlogCategories,
    allProducts,
    allProductCategories,
    allContentPages,
    publishedPages,
  ] = await Promise.all([
    blogEnabled
      ? settled(cachedBlogPosts(host, locale, `${apiBaseUrl}/blog/post?languageCode=${locale}`))
      : Promise.resolve([]),
    blogEnabled
      ? settled(cachedBlogCategories(host, locale, `${apiBaseUrl}/blog/category?languageCode=${locale}`))
      : Promise.resolve([]),
    catalogueEnabled
      ? settled(cachedSitemapProducts(host, locale, `${apiBaseUrl}/product?languageCode=${locale}`))
      : Promise.resolve([]),
    catalogueEnabled
      ? settled(cachedProductCategories(host, locale, `${apiBaseUrl}/product/category?languageCode=${locale}`))
      : Promise.resolve([]),
    // Ungated: a content page is published or it is not, and the API
    // returns only published rows to an anonymous caller.
    settled(cachedContentPages(host, locale, `${apiBaseUrl}/content-page?languageCode=${locale}`)),
    // A store's own layouts: there are none without one. Fails closed
    // (`null`, logged there), so a failed read lists no custom page.
    tenant ? publishedPagesForHost(host, apiBaseUrl) : Promise.resolve(null),
  ])
  if (tenant && publishedPages === null) complete = false

  /**
   * A record's entry in each language the store serves and the record is
   * written in, with its alternates where there is more than one, as the
   * module writes them for the static pages (`resolveSitemapEntries`): the
   * languages by their tag, then `x-default`. A page in another language
   * names one of these as its canonical. A record written in none of them
   * is served in the default one, whose page names itself.
   */
  const entriesOf = (
    path: string,
    written: readonly string[],
    entry: (locale: SupportedLocale) => Omit<StoreSitemapEntry, 'loc' | 'alternatives'>,
  ) => {
    const found = served.filter(locale => written.includes(locale))
    const locales = found.length ? found : [DEFAULT_LOCALE]
    const addressIn = (locale: SupportedLocale) => baseUrl + localizedPath(locale, path)
    const alternatives = [
      ...locales.map(locale => ({ hreflang: LOCALE_PROPERTIES[locale].language, href: addressIn(locale) })),
      ...(locales.includes(DEFAULT_LOCALE) ? [{ hreflang: 'x-default', href: addressIn(DEFAULT_LOCALE) }] : []),
    ]
    return locales.map(locale => asSitemapUrl({
      loc: addressIn(locale),
      ...entry(locale),
      ...(locales.length > 1 && { alternatives }),
    }))
  }

  const urls = [
    // Blog categories — omitted when blog is disabled for this tenant
    ...allBlogCategories.flatMap(category => entriesOf(
      blogCategoryPath(category.id, category.slug),
      category.locales,
      () => ({
        changefreq: 'weekly',
        priority: 0.5,
        lastmod: new Date(category.updatedAt),
      }),
    )),
    // Blog posts — omitted when blog is disabled for this tenant
    ...allPosts.flatMap(post => entriesOf(
      blogPostPath(post.id, post.slug),
      post.locales,
      () => ({
        changefreq: 'daily',
        priority: 0.8,
        lastmod: new Date(post.updatedAt),
      }),
    )),
    // Product categories (lower priority than products)
    ...allProductCategories.flatMap(category => entriesOf(
      categoryPath(category.id, category.slug),
      category.locales,
      () => ({
        changefreq: 'weekly',
        priority: 0.6,
        lastmod: new Date(category.updatedAt),
      }),
    )),
    // Content pages, minus the ones a dedicated legal route already
    // serves. `/info/terms` and `/terms-of-use` render the same
    // document, and `/info/[slug]` 301s to the canonical route — so
    // listing both would put a redirect in the sitemap and advertise two
    // addresses for one page. Same map the redirect and the footer read.
    //
    // The canonical legal routes are NOT emitted here. They come from
    // static route discovery and are gated per tenant in
    // `server/plugins/sitemap-tenant-gate.ts`, which drops the ones
    // whose ContentPage that tenant has not published. Emitting them
    // here as well would hand the module two entries for one `loc`.
    ...allContentPages
      .filter(page => !LEGAL_ROUTE_BY_SLUG.has(page.slug))
      .flatMap(page => entriesOf(
        contentPagePath(page.slug),
        page.locales,
        () => ({
          changefreq: 'monthly',
          priority: 0.4,
          lastmod: new Date(page.updatedAt),
        }),
      )),
    // Custom pages: every published page no static route renders, at
    // `/<key>` where the catch-all serves it. They were in no
    // store's sitemap. The path, not `baseUrl`: `_i18nTransform`
    // expands it into the locale variants and their hreflang set, as
    // for the static routes, and the tenant gate then keeps only the
    // locales the store serves.
    ...(publishedPages ?? [])
      .filter(page => isCustomPageSlug(page.key))
      .map(page => asSitemapUrl({
        loc: `/${page.key}`,
        changefreq: 'weekly',
        priority: 0.7,
        lastmod: new Date(page.updatedAt),
        _i18nTransform: true,
      })),
    // Products (highest priority for e-commerce)
    ...allProducts.flatMap(product => entriesOf(
      productPath(product.id, product.slug),
      product.locales,
      entryLocale => ({
        changefreq: 'daily',
        priority: 0.9,
        lastmod: new Date(product.updatedAt),
        images: product.image
          ? [{
              loc: buildMediaStreamImageUrl(mediaStreamBase, product.image.path, SEARCH_IMAGE_VARIANT),
              // The entry's own language; any other's name for a product
              // written in none the store serves, so the field is never empty.
              title: product.image.texts[entryLocale]?.title
                || Object.values(product.image.texts).find(({ title }) => title)?.title
                || undefined,
              caption: product.image.texts[entryLocale]?.caption || undefined,
            }]
          : undefined,
      }),
    )),
  ]
  return { urls, complete }
}
