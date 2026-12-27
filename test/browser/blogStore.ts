import type { IncomingMessage, ServerResponse } from 'node:http'
import type { BuilderNode } from '../../shared/types/builder'
import { makeBlogAuthor, makeBlogCategory, makeBlogCategoryDetail, makeBlogPost, makeBlogPostDetail, makeBlogQuizQuestion, makeBlogTag } from '../fixtures/blog'
import { sendJson } from '../helpers/e2e'
import { realBlocks } from '../helpers/realBlocks'
import { STORE_TEXT, listingStoreUpstream, savedWith } from './listingStore'
import type { Saved } from './listingStore'
import { WIDE, sendSavedPage, wordOf } from './store'

/**
 * Django's side of the blog for the `browser` project: thirty posts in two
 * categories by one author, a category without any, and the blog's pages as
 * stores saved them, by the first word of the store's host (`wordOf`). The
 * lists of posts and of categories are those stores' alone: the store of a
 * design's own host keeps its few, which its sections and menus show.
 */
const PICTURE = { mainImagePath: 'media/blog/uploads/picture.jpg', mainImageWidth: 1600, mainImageHeight: 900 }
const name = (el: string, en: string) => ({ el: { name: el, description: '' }, en: { name: en, description: '' } })

const CATEGORIES = [
  makeBlogCategory({ id: 1, translations: name('Οδηγοί', 'Guides'), postCount: 20, ...PICTURE }),
  makeBlogCategory({ id: 2, translations: name('Νέα', 'News'), postCount: 10, ...PICTURE }),
  makeBlogCategory({ id: 3, translations: name('Κενή', 'Empty'), postCount: 0 }),
]
export const CATEGORY_FOOTER = 'Συχνές ερωτήσεις των οδηγών'
const detailOf = (id: number) => makeBlogCategoryDetail({
  ...CATEGORIES[id - 1]!,
  ...(id === 1 && { translations: { el: { ...name('Οδηγοί', '').el, introText: '<p>Πριν αγοράσετε.</p>', footerText: `<h2>${CATEGORY_FOOTER}</h2><p>Απαντήσεις.</p>` } } }),
})

export const AUTHOR = 'Άννα Βέρα'
const author = makeBlogAuthor({
  id: 1,
  numberOfPosts: 30,
  totalLikesReceived: 12,
  website: 'https://example.com',
  translations: { el: { bio: '<p>Γράφει για τη φόρτιση.</p>' } },
  user: { id: 1, username: null, firstName: 'Άννα', lastName: 'Βέρα', mainImagePath: PICTURE.mainImagePath, mainImageWidth: 800, mainImageHeight: 800 },
})

/** Every third post is news, the others guides; the seventh has no picture. */
const POSTS = Array.from({ length: 30 }, (_, index) => index + 1).map(id => makeBlogPost({
  id,
  ...(id !== 7 && PICTURE),
  category: id % 3 === 0 ? 2 : 1,
  translations: { el: { title: `Άρθρο ${id}`, subtitle: `Περίληψη ${id}` }, en: { title: `Post ${id}`, subtitle: `Summary ${id}` } },
  likesCount: 3,
  commentsCount: 0,
  viewCount: 40,
}))

const PARAGRAPH = `<p>${'Κείμενο του άρθρου που διαβάζεται ώς το τέλος. '.repeat(12)}</p>`
export const ARTICLE_START = 'Αρχή του άρθρου'
export const ARTICLE_END = 'Τέλος του άρθρου'
/** The states of a post, by its id: a plain one, and one of a series with a quiz. */
export const POST_IDS = { plain: 1, series: 2 } as const
function postOf(id: number, extra: string) {
  const { author: _author, tags: _tags, category, ...post } = POSTS[id - 1]!
  return makeBlogPostDetail({
    ...post,
    author,
    category: detailOf(category),
    translations: { el: { title: `Άρθρο ${id}`, subtitle: `Περίληψη ${id}`, body: `<p>${ARTICLE_START}</p>${extra}${['Πρώτα', 'Μετά', 'Στο τέλος'].map(title => `<h2>${title}</h2>${PARAGRAPH}${PARAGRAPH}`).join('')}<p>${ARTICLE_END}</p>` } },
    ...(id === POST_IDS.series && {
      quiz: [makeBlogQuizQuestion()],
    }),
  })
}

const pageOf = <T>(all: readonly T[], query: URLSearchParams) => {
  const [page, size] = [Number(query.get('page') ?? 1), Number(query.get('pageSize') ?? 10)]
  const results = all.slice((page - 1) * size, page * size)
  const totalPages = Math.max(1, Math.ceil(all.length / size))
  const link = (to: number) => to >= 1 && to <= totalPages ? `http://api.localhost/?page=${to}` : null
  return { count: all.length, links: { next: link(page + 1), previous: link(page - 1) }, totalPages, pageSize: size, pageTotalResults: results.length, page, results }
}
function posts(query: URLSearchParams) {
  const [category, search] = [query.get('category'), query.get('search')]
  return pageOf(POSTS
    .filter(post => !category || category.split(',').map(Number).includes(post.category))
    .filter(post => !search || post.translations.el!.title!.toLowerCase().includes(search.toLowerCase())), query)
}

/** What Django answers at `path`; `extra` stands in the texts a store writes itself: a post's, its author's. */
function answerOf(path: string, query: URLSearchParams, extra: string): unknown {
  const [, kind, id, rest] = path.match(/^\/blog\/(post|category|author|tag)(?:\/(\d+))?(?:\/(.+))?$/) ?? []
  const record = Number(id)
  switch (kind) {
    case 'post':
      if (!id) return posts(query)
      if (record > POSTS.length) return undefined
      if (rest === 'related_posts') return POSTS.slice(10, 13)
      if (rest === 'comments') return pageOf([], query)
      if (rest === 'update_view_count') return { viewsCount: 41 }
      return rest ? undefined : postOf(record, extra)
    case 'category':
      if (!id) return pageOf(CATEGORIES, query)
      if (record > CATEGORIES.length) return undefined
      return rest ? pageOf(POSTS.filter(({ category }) => category === record), query) : detailOf(record)
    case 'author':
      if (!id) return pageOf([{ ...author, user: author.user.id }], query)
      return rest ? pageOf(POSTS, query) : { ...author, translations: { el: { bio: `${author.translations.el!.bio}${extra}` } } }
    case 'tag':
      return pageOf([1, 2].map(tag => makeBlogTag({ id: tag })), query)
    default:
      return undefined
  }
}

/** The blog's pages, each at an address that has something to show, with its anchor. */
export const BLOG_PAGES = {
  'blog': { address: '/blog', anchor: 'blog_listing' },
  'blog-category': { address: '/blog/category/1/category-1', anchor: 'blog_listing' },
  'blog-categories': { address: '/blog/categories', anchor: 'blog_category_list' },
  'blog-author': { address: '/blog/author/1', anchor: 'blog_author' },
  'blog-post': { address: `/blog/post/${POST_IDS.plain}/post-1`, anchor: 'article' },
} as const
export type BlogPage = keyof typeof BLOG_PAGES

const section = (type: string, settings: Record<string, unknown> = {}): BuilderNode => ({ type: `${type}@${realBlocks.find(block => block.type === type)!.version}`, settings })
const middle = { inside: section('rich_text', { content: '<p>Μέσα στο άρθρο</p>' }) }
/** What stores had published on a post before it had an anchor: bands below it, a section inside its text, and both. */
const bands = { carousel: section('hero_banner', { heading: 'Ζώνη κάτω από το άρθρο' }), text: section('rich_text', { content: `<p>${STORE_TEXT}</p>` }) }
export const PUBLISHED_BEFORE = { 'was-below': { bands }, 'was-inside': { middle }, 'was-both': { bands, middle } } as const

/** The word of the store whose texts are wider than a phone: its articles, the sections above, inside and below them, and its authors'. */
export const WIDE_TEXTS = 'wide'
const wide = section('rich_text', { content: WIDE })

/** The blog's reads, and for the rest the shop's and the store's own. */
export function blogStoreUpstream(req: IncomingMessage, res: ServerResponse, url: URL): void {
  const path = url.pathname.replace('/api/v1', '')
  const template = path.match(/^\/builder\/published\/(blog.*)$/)?.[1]
  if (template) {
    const word = wordOf(req)
    const before: { bands?: Record<string, BuilderNode>, middle?: Record<string, BuilderNode> } | undefined = PUBLISHED_BEFORE[word as keyof typeof PUBLISHED_BEFORE]
    if (word === WIDE_TEXTS && template === 'blog-post') return sendSavedPage(res, template, { above: wide, article: section('article'), below: wide })
    if (word === WIDE_TEXTS && template === 'blog-post-middle') return sendSavedPage(res, template, { inside: wide })
    if (template === 'blog-post-middle') return sendSavedPage(res, template, before?.middle ?? 404)
    if (template === 'blog-post' && before) return sendSavedPage(res, template, before.bands ?? 404)
    if (Object.hasOwn(BLOG_PAGES, template)) {
      const { anchor } = BLOG_PAGES[template as BlogPage]
      return sendSavedPage(res, template, savedWith((version = 1) => ({ type: `${anchor}@${version}`, settings: {} }))[word as Saved] ?? 404)
    }
  }
  const ownList = ['/blog/post', '/blog/category', '/blog/tag'].includes(path) && String(req.headers['x-forwarded-host']).split('.').length < 3
  const answer = ownList ? undefined : answerOf(path, url.searchParams, wordOf(req) === WIDE_TEXTS ? WIDE : '')
  if (answer === undefined) return listingStoreUpstream(req, res, url)
  sendJson(res, answer)
}
