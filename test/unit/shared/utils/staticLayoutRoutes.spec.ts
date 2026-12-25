import { describe, expect, it } from 'vitest'
import { STATIC_LAYOUT_ROUTES, anchorOpensPage, standardPageTypes, staticLayoutAddress, staticLayoutPageTypesFor } from '~~/shared/utils/staticLayoutRoutes'

describe('staticLayoutPageTypesFor', () => {
  it('lists every page type for no design', () => {
    expect(staticLayoutPageTypesFor()).toEqual(Object.keys(STATIC_LAYOUT_ROUTES))
  })

  it('gives a design the page types that name no design and the ones that name it', () => {
    expect(staticLayoutPageTypesFor('webside')).toEqual(Object.keys(STATIC_LAYOUT_ROUTES))
  })

  it('leaves the page types of another design out', () => {
    expect(staticLayoutPageTypesFor('ekfyseosfyteias')).toEqual(['home', 'products', 'products-category', 'product', 'search', 'blog', 'blog-category', 'blog-categories', 'blog-author', 'blog-post', 'blog-post-middle', 'contact', 'feedback', 'withdrawal', 'about', 'vision'])
  })
})

describe('standardPageTypes', () => {
  it('is the anchor alone, but for the product page, whose order each design has', () => {
    expect(standardPageTypes('contact', 'webside')).toEqual(['contact_form'])
    expect(standardPageTypes('products')).toEqual(['product_listing'])
    expect(standardPageTypes('products-category', 'webside')).toEqual(['product_listing'])
    expect(standardPageTypes('search', 'demo')).toEqual(['search_results'])
    expect(standardPageTypes('product', 'demo')).toEqual(['product_main', 'product_reviews', 'product_suggestions'])
    expect(standardPageTypes('product', null)).toEqual(['product_main', 'product_reviews', 'product_suggestions'])
    expect(standardPageTypes('product', 'webside')).toEqual(['product_main', 'product_suggestions', 'product_reviews'])
  })
})

describe('anchorOpensPage', () => {
  it('holds for the product and the article, which come before what a store adds, and for no form, list or search, which come after what a store adds', () => {
    expect(anchorOpensPage('product_main')).toBe(true)
    expect(anchorOpensPage('article')).toBe(true)
    expect(anchorOpensPage('contact_form')).toBe(false)
    expect(anchorOpensPage('blog_listing')).toBe(false)
    expect(anchorOpensPage('blog_author')).toBe(false)
    expect(anchorOpensPage('blog_category_list')).toBe(false)
    expect(anchorOpensPage('product_listing')).toBe(false)
    expect(anchorOpensPage('search_results')).toBe(false)
  })
})

describe('staticLayoutAddress', () => {
  it('leads to the page itself, and for the template of a record to the list of them', () => {
    expect(staticLayoutAddress('contact')).toBe('/contact')
    expect(staticLayoutAddress('product')).toBe('/products')
    expect(staticLayoutAddress('products-category')).toBe('/products')
    expect(staticLayoutAddress('search')).toBe('/search')
    expect(staticLayoutAddress('blog-post')).toBe('/blog')
    expect(staticLayoutAddress('blog-author')).toBe('/blog')
    expect(staticLayoutAddress('blog-category')).toBe('/blog/categories')
    expect(staticLayoutAddress('blog-categories')).toBe('/blog/categories')
  })
})
