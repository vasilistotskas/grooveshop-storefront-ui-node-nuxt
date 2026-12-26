import { describe, expect, it } from 'vitest'
import {
  builderDocumentAnchor,
  builderDocumentAt,
  builderDocumentKey,
  builderDocumentMakesPage,
  builderDocumentOutlet,
  builderDocumentPath,
  builderDocumentRecord,
  builderLinkingDocuments,
  builderRecordAt,
  builderSharePath,
  builderSurfaceOf,
  hasBuilderCanvasMarker,
  isBuilderEditorPath,
  isBuilderSharePath,
  parseBuilderDocumentKey,
  previewReadFailed,
} from '~~/shared/utils/builderEditor'
import type { PublishProblem } from '~~/shared/openapi/types.gen'
import { makeBuilderDocumentInvalidError, makeBuilderProblem } from '~~/test/fixtures/builderDocument'

describe('isBuilderEditorPath', () => {
  it.each(['/_builder', '/_builder/', '/en/_builder', '/el/_builder?ticket=abc'])('is true for the editor at %j', (path) => {
    expect(isBuilderEditorPath(path)).toBe(true)
  })

  it.each(['/', '/en', '/_builder-tips', '/blog/_builder', '/fr/_builder', '/_builder/preview'])('is false for %j', (path) => {
    expect(isBuilderEditorPath(path)).toBe(false)
  })
})

describe('hasBuilderCanvasMarker', () => {
  it.each(['/?builder-canvas', '/products?builder-canvas=1', '/en/blog?page=2&builder-canvas', '/contact?builder-canvas#form'])('is true for the preview at %j', (path) => {
    expect(hasBuilderCanvasMarker(path)).toBe(true)
  })

  it.each(['/', '/products?builder-canvas-x', '/builder-canvas', '/?q=builder-canvas', '/#builder-canvas'])('is false for %j', (path) => {
    expect(hasBuilderCanvasMarker(path)).toBe(false)
  })
})

describe('builderSurfaceOf', () => {
  it.each([
    ['/_builder', 'editor'],
    ['/en/_builder?doc=template:home', 'editor'],
    ['/_builder/preview/abc_def-ghi?page=home', 'share'],
    ['/en/_builder/preview/abc_def-ghi', 'share'],
    ['/?builder-canvas', 'canvas'],
    ['/en/products?builder-canvas', 'canvas'],
    ['/products', null],
    ['/', null],
  ])('reads %j as %j', (path, surface) => {
    expect(builderSurfaceOf(path)).toBe(surface)
  })
})

describe('isBuilderSharePath', () => {
  it.each(['/_builder/preview/abc', '/en/_builder/preview/abc?page=about'])('is true for the share link at %j', (path) => {
    expect(isBuilderSharePath(path)).toBe(true)
  })

  it.each(['/_builder', '/_builder/preview', '/_builder/preview/', '/preview/abc', '/en/blog'])('is false for %j', (path) => {
    expect(isBuilderSharePath(path)).toBe(false)
  })

  it('is the address builderSharePath writes, which names the page of the link', () => {
    const path = builderSharePath('tok-en_1', 'summer-sale')

    expect(path).toBe('/_builder/preview/tok-en_1?page=summer-sale')
    expect(isBuilderSharePath(path)).toBe(true)
    expect(builderSharePath('tok-en_1', 'search', 'USB-C &')).toBe('/_builder/preview/tok-en_1?page=search&query=USB-C+%26')
  })
})

describe('document keys', () => {
  it.each([
    ['group:header', { kind: 'group', name: 'header' }],
    ['template:blog-post', { kind: 'template', name: 'blog-post' }],
    ['page:summer-sale', { kind: 'page', name: 'summer-sale' }],
    ['theme', { kind: 'theme' }],
  ])('reads %j', (key, parsed) => {
    expect(parseBuilderDocumentKey(key)).toEqual(parsed)
  })

  it('writes the key it reads', () => {
    expect(builderDocumentKey('group', 'footer')).toBe('group:footer')
    expect(parseBuilderDocumentKey(builderDocumentKey('page', 'a'))).toEqual({ kind: 'page', name: 'a' })
  })
})

describe('builderDocumentPath', () => {
  it.each([
    ['template:home', '/'],
    ['template:products', '/products'],
    ['template:blog', '/blog'],
    ['template:blog-post', undefined],
    ['template:blog-post-middle', undefined],
    ['template:about', '/about'],
    ['template:offers', '/offers'],
    ['template:content-page', undefined],
    ['template:message', undefined],
    ['template:not-found', undefined],
    ['page:summer-sale', '/summer-sale'],
    ['template:unknown-type', undefined],
    ['group:header', undefined],
    ['theme', undefined],
  ])('draws %j at %j', (key, path) => {
    expect(builderDocumentPath(key)).toBe(path)
  })
})

describe('builderDocumentOutlet', () => {
  it.each([
    ['template:message', '/newsletter/confirm/preview'],
    ['template:not-found', '/not-found'],
    ['page:message', undefined],
    ['template:contact', undefined],
    ['template:content-page', undefined],
    ['template:unknown-type', undefined],
    ['theme', undefined],
  ])('%j is previewed at %j', (key, path) => {
    expect(builderDocumentOutlet(key)).toBe(path)
  })
})

describe('builderDocumentRecord', () => {
  it.each([
    ['template:blog-post', 'blogPost'],
    ['template:blog-post-middle', 'blogPost'],
    ['template:products-category', 'category'],
    ['template:blog-category', 'blogCategory'],
    ['template:blog-author', 'blogAuthor'],
    ['template:content-page', 'contentPage'],
    ['template:message', undefined],
    ['template:not-found', undefined],
    ['template:blog-categories', undefined],
    ['template:products', undefined],
    ['template:blog', undefined],
    ['page:blog-post', undefined],
    ['template:unknown-type', undefined],
    ['theme', undefined],
  ])('%j is drawn on every record of the kind %j', (key, kind) => {
    expect(builderDocumentRecord(key)).toBe(kind)
  })
})

describe('builderDocumentAnchor', () => {
  it.each([
    ['template:contact', 'contact_form'],
    ['template:feedback', 'feedback_form'],
    ['template:withdrawal', 'withdrawal_form'],
    ['template:products', 'product_listing'],
    ['template:products-category', 'product_listing'],
    ['template:search', 'search_results'],
    ['template:blog', 'blog_listing'],
    ['template:blog-category', 'blog_listing'],
    ['template:blog-categories', 'blog_category_list'],
    ['template:blog-author', 'blog_author'],
    ['template:blog-post', 'article'],
    ['template:blog-post-middle', undefined],
    ['template:offers', 'offers_listing'],
    ['template:gift-cards', 'gift_card_purchase'],
    ['template:loyalty-program', 'loyalty_programme'],
    ['template:content-page', 'content_text'],
    ['template:message', 'message_result'],
    ['template:not-found', 'not_found'],
    // Drawn on the contact page too, and held to the same rule by Django.
    ['page:contact', 'contact_form'],
    ['template:home', undefined],
    ['page:summer-sale', undefined],
    ['page:constructor', undefined],
    ['group:contact', undefined],
    ['theme', undefined],
  ])('the working part of %j is %j', (key, anchor) => {
    expect(builderDocumentAnchor(key)).toBe(anchor)
  })
})

describe('builderRecordAt', () => {
  it.each([
    ['/blog/post/12/my-slug', 'blogPost', '/blog/post/12/my-slug'],
    ['/en/blog/post/12/my-slug/?utm_source=x#comments', 'blogPost', '/blog/post/12/my-slug'],
    ['/blog', 'blogPost', undefined],
    ['/blog/category/3/news', 'blogPost', undefined],
    ['/products/12/phone', 'blogPost', undefined],
    ['/products/12/phone', 'product', '/products/12/phone'],
    ['/products/category/3/phones', 'product', undefined],
    ['/products', 'product', undefined],
    ['/en/products/category/3/phones', 'category', '/products/category/3/phones'],
    ['/blog/author/7', 'blogAuthor', '/blog/author/7'],
    ['/en/blog/category/3/news', 'blogCategory', '/blog/category/3/news'],
    ['/blog/categories', 'blogCategory', undefined],
    ['/blog/author/7/posts/2', 'blogAuthor', undefined],
    ['/en/info/faq', 'contentPage', '/info/faq'],
    ['/terms-of-use', 'contentPage', '/terms-of-use'],
    ['/en/privacy-policy?x=1', 'contentPage', '/privacy-policy'],
    ['/info', 'contentPage', undefined],
    ['/info/faq/more', 'contentPage', undefined],
    ['/terms-of-use/more', 'contentPage', undefined],
    ['/contact', 'contentPage', undefined],
  ] as const)('%j is a page of the kind %j: %j', (path, kind, route) => {
    expect(builderRecordAt(path, kind)).toBe(route)
  })
})

describe('builderDocumentAt', () => {
  const keys = ['group:header', 'template:home', 'template:blog', 'template:blog-post', 'template:blog-post-middle', 'template:about', 'page:summer-sale', 'page:about']

  it.each([
    ['/', 'template:home'],
    ['/en', 'template:home'],
    ['/en/', 'template:home'],
    ['/blog', 'template:blog'],
    ['/en/blog', 'template:blog'],
    ['/blog/post/12/my-slug', undefined],
    ['/about', 'template:about'],
    ['/summer-sale', 'page:summer-sale'],
    ['/en/summer-sale/?utm_source=x#top', 'page:summer-sale'],
    ['/products', undefined],
    ['/products/12/phone', undefined],
    ['/cart', undefined],
  ])('opens %j as %j', (path, key) => {
    expect(builderDocumentAt(path, keys)).toBe(key)
  })
})

describe('builderLinkingDocuments', () => {
  /** A refusal with `problems` as the app's `$api` throws it: Django's body in `data`. */
  const refusalWith = (...problems: Partial<PublishProblem>[]) => ({ data: makeBuilderDocumentInvalidError(problems.map(makeBuilderProblem)) })

  it('returns the linking document keys from a page_in_use problem, dropping empty entries', () => {
    expect(builderLinkingDocuments(refusalWith({}))).toEqual(['group:header', 'template:home'])
    expect(builderLinkingDocuments(refusalWith({ params: { documents: ',group:header,,template:home,' } }))).toEqual(['group:header', 'template:home'])
  })

  it('returns undefined for another problem code', () => {
    expect(builderLinkingDocuments(refusalWith({ code: 'too_many_pages', message: 'Too many pages.', params: { documents: 'template:home' } }))).toBeUndefined()
  })

  it('returns undefined when the page_in_use problem carries no params or no documents', () => {
    expect(builderLinkingDocuments(refusalWith({ params: null }))).toBeUndefined()
    expect(builderLinkingDocuments(refusalWith({ params: undefined }))).toBeUndefined()
    expect(builderLinkingDocuments(refusalWith({ params: { documents: '' } }))).toBeUndefined()
  })

  it.each([
    ['an Error instance', new Error('network down')],
    ['null', null],
    ['a non-builder API body', { data: { detail: 'Bad request.', code: 'bad_request' } }],
  ])('returns undefined for a non-API or non-builder error (%s)', (_label, error) => {
    expect(builderLinkingDocuments(error)).toBeUndefined()
  })
})

describe('builderDocumentMakesPage', () => {
  it.each([
    ['template:about', true], ['template:vision', true], ['page:lookbook', true], ['page:about', true],
    ['template:home', false], ['template:contact', false], ['page:contact', false], ['template:blog-post-middle', false],
    ['group:header', false], ['theme', false],
  ])('%s: %s', (key, makes) => {
    expect(builderDocumentMakesPage(key)).toBe(makes)
  })
})

describe('previewReadFailed', () => {
  const page = { sections: [] }

  it.each([
    ['nothing failed', { pages: { 'template:home': page }, navigation: {} }, false],
    ['a section of the page', { pages: { 'template:home': { ...page, readFailed: true as const } }, navigation: {} }, true],
    ['a section around the header or the footer', { pages: { 'template:home': page }, navigation: { readFailed: true as const } }, true],
  ])('says whether something could not be read: %s', (_case, preview, failed) => {
    expect(previewReadFailed(preview)).toBe(failed)
  })
})
