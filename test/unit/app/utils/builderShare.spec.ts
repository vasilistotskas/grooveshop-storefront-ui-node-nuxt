import { describe, expect, it } from 'vitest'
import { STATIC_LAYOUT_ROUTES } from '~~/shared/utils/staticLayoutRoutes'
import { builderShareBody } from '~/utils/builderShare'

describe('builderShareBody', () => {
  it.each([
    ['home', 'home'],
    ['products', 'products'],
    ['search', 'search'],
    ['blog', 'blog'],
    ['blog-categories', 'blog-categories'],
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

  it('draws a page the store made with the custom page body, which asks for its slug', () => {
    expect(builderShareBody('summer-sale')).toEqual({ key: 'custom-page', props: { slug: 'summer-sale' } })
  })

  it('knows every page type that has a route of its own', () => {
    for (const page of Object.keys(STATIC_LAYOUT_ROUTES)) {
      expect(builderShareBody(page).key).not.toBe('custom-page')
    }
  })
})
