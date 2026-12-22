import type { RequestEvent } from 'nuxt/server'
import type { SupportedLocale } from '~~/i18n/locales'
import { useRuntimeConfig } from 'nuxt/server'

/**
 * The store's Google News sitemap (`NEWS_SITEMAP_PATH`), built here for
 * `server/routes/news-sitemap.xml.ts` in the format Google documents:
 * https://developers.google.com/search/docs/crawling-indexing/sitemaps/news-sitemap
 *
 * Its reads are not cached: the route rule keeps the finished document, and
 * a second cache under it would let an article stay past its two days, or
 * miss, for the sum of both.
 */

/** Google reads only articles of the last two days from a news sitemap. */
const NEWS_WINDOW_MS = 2 * 24 * 60 * 60 * 1000

/** The most `<news:news>` entries Google accepts in one sitemap. */
export const NEWS_SITEMAP_MAX_ENTRIES = 1000

/** The largest page Django's lists serve. */
const POSTS_PER_READ = 100

/** What XML 1.0 cannot hold, escaped or not (a control character pasted into a title). */
const NOT_XML = /[^\t\n\r\u{20}-\u{D7FF}\u{E000}-\u{FFFD}\u{10000}-\u{10FFFF}]/gu

const xmlText = (text: string): string => escapeHtmlAttribute(text.replace(NOT_XML, ''))

/** The languages of the store the post is written in: a body, as the post page's own canonical is decided, and the title Google requires. */
function writtenLocales(post: Pick<BlogPostDetail, 'translations'>, served: readonly SupportedLocale[]): SupportedLocale[] {
  const withBody = translatedLocales(post.translations, 'body')
  const withTitle = translatedLocales(post.translations, 'title')
  return served.filter(locale => withBody.includes(locale) && withTitle.includes(locale))
}

/**
 * The document: one entry per article live now and first published in the
 * last two days, and per language the store serves and the article is
 * written in, newest first. An empty `<urlset>` when there is none, which
 * Google accepts. Throws when a read fails, so no list is ever cut short.
 */
export async function newsSitemapXml(event: RequestEvent, tenant: TenantConfig): Promise<string> {
  const backendFetch = useBackendFetch(event)
  const postsUrl = `${useRuntimeConfig().apiBaseUrl}/blog/post`
  const publishedAfter = new Date(Date.now() - NEWS_WINDOW_MS).toISOString()
  const siteUrl = `https://${tenant.primaryDomain || requestTenantHost(event)}`
  const publication = xmlText(storeSiteName(tenant))
  const served = tenantAllowedLocales(tenant)

  const entries: string[] = []
  for (let page = 1, more = true; more && entries.length < NEWS_SITEMAP_MAX_ENTRIES; page++) {
    const { results, links } = await parseDataAs(
      backendFetch(postsUrl, {
        method: 'GET',
        query: { publishedAfter, currentlyPublished: true, ordering: '-publishedAt', pageSize: POSTS_PER_READ, page },
      }),
      zListBlogPostResponse,
    )
    more = Boolean(links?.next)

    // A list carries no body, and a translation without one is no article:
    // its page names the other language's address as canonical.
    const posts = await Promise.all(results.map(({ id }) =>
      parseDataAs(backendFetch(`${postsUrl}/${id}`, { method: 'GET' }), zRetrieveBlogPostResponse),
    ))

    for (const post of posts) {
      for (const locale of writtenLocales(post, served)) {
        entries.push(`  <url>
    <loc>${xmlText(siteUrl + localizedPath(locale, blogPostPath(post.id, post.slug)))}</loc>
    <news:news>
      <news:publication>
        <news:name>${publication}</news:name>
        <news:language>${locale}</news:language>
      </news:publication>
      <news:publication_date>${post.publishedAt}</news:publication_date>
      <news:title>${xmlText(post.translations[locale]!.title!)}</news:title>
    </news:news>
  </url>`)
      }
    }
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">',
    ...entries.slice(0, NEWS_SITEMAP_MAX_ENTRIES),
    '</urlset>',
    '',
  ].join('\n')
}
