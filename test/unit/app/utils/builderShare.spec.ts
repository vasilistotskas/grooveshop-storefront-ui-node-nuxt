import { describe, expect, it, vi } from 'vitest'
import { STATIC_LAYOUT_ROUTES } from '~~/shared/utils/staticLayoutRoutes'
import { builderShareBody } from '~/utils/builderShare'
import { isPrivatePageKey } from '~~/shared/utils/privatePreview'

describe('builderShareBody', () => {
  it.each([
    ['home', 'home'],
    ['products', 'products'],
    ['search', 'search'],
    ['blog', 'blog'],
    ['blog-categories', 'blog-categories'],
    ['offers', 'offers'],
    ['gift-cards', 'gift-cards'],
    ['loyalty-program', 'loyalty-program'],
    ['blog-post', 'blog-post'],
    ['blog-post-middle', 'blog-post'],
  ])('draws the page type %s with the body of its route (%s)', (page, key) => {
    expect(builderShareBody(page)).toEqual({ key, props: {} })
  })

  it.each(['about', 'vision', 'what-is-microlearning', 'why-microlearning'])('draws %s with the brand page, which asks for its type', (page) => {
    expect(builderShareBody(page)).toEqual({ key: 'brand-page', props: { pageType: page } })
  })

  it.each(['contact', 'feedback', 'withdrawal'])('draws %s with the page of an anchor, which asks for its type', (page) => {
    expect(builderShareBody(page)).toEqual({ key: 'template-page', props: { pageType: page } })
  })

  it('draws the page of a product, of a category and of an author with the page every one has, which asks for its record', () => {
    expect(builderShareBody('product')).toEqual({ key: 'product', props: {} })
    expect(builderShareBody('products-category')).toEqual({ key: 'products-category', props: {} })
    expect(builderShareBody('blog-category')).toEqual({ key: 'blog-category', props: {} })
    expect(builderShareBody('blog-author')).toEqual({ key: 'blog-author', props: {} })
  })

  it('hands the body of a record\'s page the record it is shown on', () => {
    const record = { id: 7, slug: 'faq', path: '/info/faq', name: '' }

    expect(builderShareBody('product', record).props).toEqual({ productId: '7' })
    expect(builderShareBody('blog-post', record).props).toEqual({ postId: 7 })
    expect(builderShareBody('blog-author', record).props).toEqual({ authorId: '7' })
    expect(builderShareBody('content-page', record)).toEqual({ key: 'info', props: { slug: 'faq' } })
    expect(builderShareBody('content-page', null)).toEqual({ key: 'info', props: {} })
  })

  it('draws a legal text with the body of the legal pages, which its own address has', () => {
    expect(builderShareBody('content-page', { id: 1, slug: 'terms', path: '/terms-of-use', name: '' })).toEqual({ key: 'legal', props: { route: 'terms-of-use' } })
  })

  it('draws a message as the newsletter\'s, and the 404 without a second header and footer', () => {
    expect(builderShareBody('message')).toEqual({ key: 'message-page', props: { message: 'newsletter-confirm' } })
    expect(builderShareBody('not-found')).toEqual({ key: 'error', props: { error: { status: 404 }, bare: true } })
  })

  it('draws a page the store made with the custom page body, which asks for its slug', () => {
    expect(builderShareBody('summer-sale')).toEqual({ key: 'custom-page', props: { slug: 'summer-sale' } })
  })

  it('knows every page type that has a route of its own', () => {
    for (const page of Object.keys(STATIC_LAYOUT_ROUTES).filter(page => !isPrivatePageKey(page))) {
      expect(builderShareBody(page).key).not.toBe('custom-page')
    }
  })

  it('draws no page that is somebody\'s own: whoever opened the link would see their own', () => {
    vi.stubGlobal('createError', (error: object) => Object.assign(new Error('refused'), error))
    expect(() => builderShareBody('cart')).toThrow(expect.objectContaining({ status: 404 }))
    vi.unstubAllGlobals()
  })
})
