import { describe, expect, it } from 'vitest'

import { zBlogAuthorDetail, zBlogCategory, zBlogCategoryDetail, zBlogComment, zBlogCommentDetail, zBlogPost, zBlogPostDetail, zBlogPostVideo, zBlogQuizQuestion, zBlogTag } from '~~/shared/openapi/zod.gen'
import { makeBlogAuthor, makeBlogCategory, makeBlogCategoryDetail, makeBlogComment, makeBlogCommentDetail, makeBlogPost, makeBlogPostDetail, makeBlogQuizQuestion, makeBlogTag, makeBlogVideo } from '~~/test/fixtures/blog'
import { problems } from '~~/test/unit/fixtures/strictSchema'

/**
 * `makeBlogComment` replaces the hand-built comments the blog specs
 * carried, whose byline had an `email` the public comment serializer
 * never sends. Parsed strictly, so a stale key fails here and names
 * itself.
 */
describe('makeBlogComment', () => {
  it('builds a default comment that parses through zBlogComment', () => {
    expect(problems(zBlogComment, makeBlogComment())).toEqual([])
  })

  it('derives the content and uuid from the id, and takes reply overrides', () => {
    const reply = makeBlogComment({ id: 4, isReply: true, parent: 1 })

    expect(problems(zBlogComment, reply)).toEqual([])
    expect(reply).toMatchObject({ id: 4, parent: 1, translations: { el: { content: 'Σχόλιο 4' } } })
    expect(reply.uuid).not.toBe(makeBlogComment().uuid)
  })
})

describe('makeBlogCommentDetail', () => {
  it('builds a reply whose parent and ancestors carry the public author, and parses through zBlogCommentDetail', () => {
    const reply = makeBlogCommentDetail({ id: 5 })

    expect(problems(zBlogCommentDetail, reply)).toEqual([])
    expect(Object.keys(reply.parentComment!.user!).sort()).toEqual(['firstName', 'id', 'lastName', 'mainImageHeight', 'mainImagePath', 'mainImageWidth', 'username'])
    expect(Object.keys(reply.ancestorsPath[0]!.user!).sort()).toEqual(['firstName', 'id', 'lastName', 'mainImageHeight', 'mainImagePath', 'mainImageWidth', 'username'])
  })
})

/**
 * A comment outlives its author's account (Django's `user` is SET_NULL):
 * Django then sends `user: null` for the comment, and for a reply whose
 * parent or ancestor that author wrote, `null` as that entry's `user`.
 * Before the schema declared it, one such comment answered the whole
 * page of comments with a 422.
 */
describe('a comment by a deleted account', () => {
  it('parses through zBlogComment with no author', () => {
    expect(problems(zBlogComment, makeBlogComment({ user: null }))).toEqual([])
  })

  it('parses through zBlogCommentDetail as a reply whose parent and ancestor have no author', () => {
    const reply = makeBlogCommentDetail({
      id: 5,
      user: null,
      parentComment: { id: 1, contentPreview: 'Σχόλιο 1', user: null, createdAt: makeBlogComment().createdAt },
      ancestorsPath: [{ id: 1, contentPreview: 'Σχόλιο 1', user: null }],
    })

    expect(problems(zBlogCommentDetail, reply)).toEqual([])
  })
})

describe('makeBlogPost', () => {
  it('builds a default post that parses through zBlogPost', () => {
    expect(problems(zBlogPost, makeBlogPost())).toEqual([])
  })

  it('derives the title, slug and uuid from the id', () => {
    const post = makeBlogPost({ id: 7 })

    expect(problems(zBlogPost, post)).toEqual([])
    expect(post).toMatchObject({ slug: 'post-7', translations: { el: { title: 'Άρθρο 7' } } })
    expect(post.uuid).not.toBe(makeBlogPost().uuid)
  })
})

// Django writes an optional choice as "one of its values, or `NullEnum`". Were
// the null read as "anything" (`$resolvers` in `openapi-ts.config.ts`), any
// value would pass and the field would lose its type.
describe('the level of a post', () => {
  it.each([
    [1, true],
    [3, true],
    [null, true],
    [4, false],
    ['1', false],
    [undefined, false],
  ])('%s: valid is %s', (level, valid) => {
    expect(zBlogPost.safeParse({ ...makeBlogPost(), level }).success).toBe(valid)
  })
})

describe('makeBlogPostDetail', () => {
  it('builds a default post with its body that parses through zBlogPostDetail', () => {
    const post = makeBlogPostDetail({ id: 7 })

    expect(problems(zBlogPostDetail, post)).toEqual([])
    expect(post).toMatchObject({ slug: 'post-7', translations: { el: { title: 'Άρθρο 7', body: '<p>Κείμενο 7</p>' } } })
  })
})

describe('makeBlogQuizQuestion', () => {
  it('builds a default question that parses through zBlogQuizQuestion, its texts following the id', () => {
    expect(problems(zBlogQuizQuestion, makeBlogQuizQuestion())).toEqual([])
    expect(makeBlogQuizQuestion({ id: 4 }).translations.el?.question).toBe('Ερώτηση 4;')
  })
})

describe('makeBlogVideo', () => {
  it('builds a default video that parses through zBlogPostVideo', () => {
    expect(problems(zBlogPostVideo, makeBlogVideo())).toEqual([])
  })

  it('derives the addresses from the video id', () => {
    expect(makeBlogVideo({ videoId: 'AAAAAAAAAAA' })).toMatchObject({
      thumbnailUrl: 'https://i.ytimg.com/vi/AAAAAAAAAAA/hqdefault.jpg',
      embedUrl: 'https://www.youtube-nocookie.com/embed/AAAAAAAAAAA',
    })
  })
})

describe('makeBlogCategory', () => {
  it('builds a default category that parses through zBlogCategory', () => {
    expect(problems(zBlogCategory, makeBlogCategory())).toEqual([])
  })

  it('derives the name and slug from the id', () => {
    expect(makeBlogCategory({ id: 3 })).toMatchObject({ slug: 'category-3', translations: { el: { name: 'Κατηγορία 3' } } })
  })
})

describe('makeBlogCategoryDetail', () => {
  it('builds a default category detail that parses through zBlogCategoryDetail', () => {
    expect(problems(zBlogCategoryDetail, makeBlogCategoryDetail())).toEqual([])
  })

  it('takes the category\'s own SEO and texts, and parses through zBlogCategoryDetail', () => {
    const detail = makeBlogCategoryDetail({
      id: 3,
      translations: { el: { name: 'Οδηγοί', description: '', introText: '<p>Αρχή</p>', footerText: '<p>Τέλος</p>', seoTitle: 'Τίτλος', seoDescription: 'Περιγραφή', seoKeywords: 'οδηγοί' } },
    })

    expect(problems(zBlogCategoryDetail, detail)).toEqual([])
    expect(detail).toMatchObject({ id: 3, slug: 'category-3', treeId: 3 })
  })
})

describe('makeBlogTag', () => {
  it('builds a default tag that parses through zBlogTag', () => {
    expect(problems(zBlogTag, makeBlogTag())).toEqual([])
  })

  it('derives the name and uuid from the id', () => {
    const tag = makeBlogTag({ id: 5 })

    expect(problems(zBlogTag, tag)).toEqual([])
    expect(tag.translations.el?.name).toBe('Ετικέτα 5')
    expect(tag.uuid).not.toBe(makeBlogTag().uuid)
  })
})

describe('makeBlogAuthor', () => {
  it('builds a default author that parses through zBlogAuthorDetail', () => {
    expect(problems(zBlogAuthorDetail, makeBlogAuthor())).toEqual([])
  })

  it('derives the uuid and the user from the id', () => {
    const author = makeBlogAuthor({ id: 4 })

    expect(problems(zBlogAuthorDetail, author)).toEqual([])
    expect(author.user).toMatchObject({ id: 4, lastName: 'Συντάκτης 4' })
    expect(author.uuid).not.toBe(makeBlogAuthor().uuid)
  })
})
