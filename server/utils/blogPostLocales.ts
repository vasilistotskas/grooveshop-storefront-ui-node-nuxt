import { defineCachedFunction } from 'nitropack/runtime'
import { useRuntimeConfig } from 'nuxt/server'
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from '~~/i18n/locales'
import type { SupportedLocale } from '~~/i18n/locales'

/** How many posts are read at once: a sitemap waits on nobody, and Django serves the shoppers meanwhile. */
const READS_AT_ONCE = 10

const WEEK_SECONDS = 60 * 60 * 24 * 7

/** The languages of `served` a post is written in: a body, as the post page's own canonical is decided, and the title a search engine shows. */
export function blogPostLocales(post: Pick<BlogPostDetail, 'translations'>, served: readonly SupportedLocale[]): SupportedLocale[] {
  const withBody = translatedLocales(post.translations, 'body')
  return titledLocales(post, served).filter(locale => withBody.includes(locale))
}

const titledLocales = (post: Pick<BlogPost, 'translations'>, served: readonly SupportedLocale[]): SupportedLocale[] => {
  const withTitle = translatedLocales(post.translations, 'title')
  return served.filter(locale => withTitle.includes(locale))
}

/**
 * The languages of one post, read from its own page's answer. Kept under the
 * time the post last changed, so an edit is read at once and every other
 * post is not read again; no purge has to name it. An answer of another time
 * is used and not kept (`current`): Django keeps a post's answer itself and
 * drops it some seconds after a save, so for that long the list has the new
 * time and the post the old text.
 */
export const readBlogPostLocales = defineCachedFunction(
  async (tenantHost: string, id: number, updatedAt: string): Promise<{ locales: SupportedLocale[], current: boolean }> => {
    const post = await parseDataAs(
      backendFetchFor({ tenantHost, locale: DEFAULT_LOCALE })(`${useRuntimeConfig().apiBaseUrl}/blog/post/${id}`, { method: 'GET' }),
      zRetrieveBlogPostResponse,
    )
    return { locales: blogPostLocales(post, SUPPORTED_LOCALES), current: post.updatedAt === updatedAt }
  },
  {
    name: 'blogPostLocales',
    maxAge: WEEK_SECONDS,
    swr: false,
    validate: ({ value }) => value?.current === true,
    getKey: (tenantHost: string, id: number, updatedAt: string) => hashedCacheKey(`${tenantHost}:${id}:${updatedAt}`),
  },
)

/**
 * The languages of `served` each post of a list is written in. A list has
 * the titles and no body, so a post titled in more than one of them is read
 * for it; a store with one language reads none. Rejects when a read fails.
 *
 * A post titled in one of them alone is taken at its title and not read, as
 * every post of a store that has just added a language is: one written only in
 * the other is then listed where its page names that other as its canonical.
 * With the languages in the list (grooveshop-django-api#1462) none is read.
 */
export async function blogPostsWithLocales<Post extends Pick<BlogPost, 'id' | 'updatedAt' | 'translations'>>(
  tenantHost: string,
  posts: readonly Post[],
  served: readonly SupportedLocale[],
): Promise<{ post: Post, locales: SupportedLocale[] }[]> {
  const localesOf = async (post: Post) => {
    const titled = titledLocales(post, served)
    if (titled.length < 2) return { post, locales: titled }
    const { locales } = await readBlogPostLocales(tenantHost, post.id, post.updatedAt)
    return { post, locales: titled.filter(locale => locales.includes(locale)) }
  }
  const found: { post: Post, locales: SupportedLocale[] }[] = []
  for (let from = 0; from < posts.length; from += READS_AT_ONCE) {
    found.push(...await Promise.all(posts.slice(from, from + READS_AT_ONCE).map(localesOf)))
  }
  return found
}
