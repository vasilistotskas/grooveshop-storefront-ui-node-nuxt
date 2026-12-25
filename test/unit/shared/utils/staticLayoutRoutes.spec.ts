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
    expect(staticLayoutPageTypesFor('ekfyseosfyteias')).toEqual(['home', 'products', 'product', 'blog', 'blog-post', 'blog-post-middle', 'contact', 'feedback', 'withdrawal', 'about', 'vision'])
  })
})

describe('standardPageTypes', () => {
  it('is the anchor alone, but for the product page, whose order each design has', () => {
    expect(standardPageTypes('contact', 'webside')).toEqual(['contact_form'])
    expect(standardPageTypes('product', 'demo')).toEqual(['product_main', 'product_reviews', 'product_suggestions'])
    expect(standardPageTypes('product', null)).toEqual(['product_main', 'product_reviews', 'product_suggestions'])
    expect(standardPageTypes('product', 'webside')).toEqual(['product_main', 'product_suggestions', 'product_reviews'])
  })
})

describe('anchorOpensPage', () => {
  it('holds for the product, which comes before what a store adds, and for no form', () => {
    expect(anchorOpensPage('product_main')).toBe(true)
    expect(anchorOpensPage('contact_form')).toBe(false)
  })
})

describe('staticLayoutAddress', () => {
  it('leads to the page itself, and for the template of a record to the list of them', () => {
    expect(staticLayoutAddress('contact')).toBe('/contact')
    expect(staticLayoutAddress('product')).toBe('/products')
    expect(staticLayoutAddress('blog-post')).toBe('/blog')
  })
})
