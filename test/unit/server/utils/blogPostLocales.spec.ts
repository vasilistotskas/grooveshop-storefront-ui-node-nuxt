import { describe, expect, it } from 'vitest'
import { blogPostLocales, blogPostsWithLocales, readBlogPostLocales } from '~~/server/utils/blogPostLocales'
import { makeBlogPost, makeBlogPostDetail } from '~~/test/fixtures/blog'
import { cacheKeyBelongsToHost } from '~~/server/utils/cacheKey'
import { backend, cacheOptionsOf } from '~~/test/helpers/nitro'

/** The languages a blog post is listed in by both sitemaps, and the reads that takes. */
const HOST = 'acme.test'
const UPDATED = '2026-11-01T10:00:00Z'
const titled = (id: number) => makeBlogPost({ id, updatedAt: UPDATED, translations: { el: { title: 'Ένα', subtitle: '' }, en: { title: 'One', subtitle: '' } } })

describe('blogPostLocales', () => {
  it.each([
    ['a title and a body', { title: 'One', body: '<p>Text</p>' }, ['el', 'en']],
    ['a title alone', { title: 'One', body: '<p>&nbsp;</p>' }, ['el']],
    ['a body alone', { title: ' ', body: '<p>Text</p>' }, ['el']],
  ])('takes a language with %s for %j', (_case, en, locales) => {
    const { translations } = makeBlogPostDetail()

    expect(blogPostLocales({ translations: { ...translations, en: { subtitle: '', ...en } } }, ['el', 'en'])).toEqual(locales)
    expect(blogPostLocales({ translations: { ...translations, en: { subtitle: '', ...en } } }, ['el'])).toEqual(['el'])
  })
})

describe('blogPostsWithLocales', () => {
  it('keeps what it read of a post under the store and the time the post changed', () => {
    const { getKey, swr } = cacheOptionsOf(readBlogPostLocales) as { getKey: (host: string, id: number, updatedAt: string) => string, swr: boolean }
    const key = getKey(HOST, 1, UPDATED)

    expect(getKey(HOST, 1, UPDATED)).toBe(key)
    expect(new Set([key, getKey(HOST, 2, UPDATED), getKey(HOST, 1, '2026-12-01T10:00:00Z'), getKey('other.test', 1, UPDATED)]).size).toBe(4)
    expect(cacheKeyBelongsToHost(`nitro:functions:blogPostLocales:${key}.json`, HOST)).toBe(true)
    // Another text is another key: nothing may answer with the text of before.
    expect(swr).toBe(false)
  })

  it('keeps no answer of another time than the list\'s: Django can still give the text of before the save', async () => {
    const { validate } = cacheOptionsOf(readBlogPostLocales) as unknown as { validate: (entry: { value?: unknown }) => boolean }
    const kept = async (listed: string) => validate({ value: await readBlogPostLocales(HOST, 1, listed) })
    backend.reply(makeBlogPostDetail({ id: 1, updatedAt: UPDATED }))

    expect(await kept(UPDATED)).toBe(true)
    expect(await kept('2026-11-01T10:00:05Z')).toBe(false)
    expect(validate({})).toBe(false)
    // It is used all the same: Django's purge of the sitemap follows.
    expect((await readBlogPostLocales(HOST, 1, '2026-11-01T10:00:05Z')).locales).toEqual(['el'])
  })

  it('reads ten posts at a time, and answers them in their order', async () => {
    let [open, most] = [0, 0]
    backend.reply(async ({ url }) => {
      most = Math.max(most, ++open)
      await Promise.resolve()
      open--
      const id = Number(url.pathname.split('/').at(-1))
      const { translations } = makeBlogPostDetail()
      return makeBlogPostDetail({ id, translations: id % 2 ? translations : { el: { ...translations.el }, en: { title: 'One', subtitle: '', body: '<p>Text</p>' } } })
    })
    const posts = Array.from({ length: 23 }, (_, index) => titled(index + 1))

    const found = await blogPostsWithLocales(HOST, posts, ['el', 'en'])

    expect(found.map(({ post, locales }) => [post.id, locales])).toEqual(posts.map(({ id }) => [id, id % 2 ? ['el'] : ['el', 'en']]))
    expect(most).toBe(10)
  })
})
