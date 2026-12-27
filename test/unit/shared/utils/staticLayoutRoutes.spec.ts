import { describe, expect, it } from 'vitest'
import { PAGE_ANCHORS, PRIVATE_PAGE_SECTIONS, STATIC_LAYOUT_ROUTES, anchorLeadsPage, anchorOpensPage, layoutAccepts, standardPageTypes, staticLayoutAddress, staticLayoutIndexed, staticLayoutPageTypesFor } from '~~/shared/utils/staticLayoutRoutes'

describe('staticLayoutPageTypesFor', () => {
  it('lists every page type for no design', () => {
    expect(staticLayoutPageTypesFor()).toEqual(Object.keys(STATIC_LAYOUT_ROUTES))
  })

  it('gives a design the page types that name no design and the ones that name it', () => {
    expect(staticLayoutPageTypesFor('webside')).toEqual(Object.keys(STATIC_LAYOUT_ROUTES))
  })

  it('leaves the page types of another design out', () => {
    expect(staticLayoutPageTypesFor('ekfyseosfyteias')).toEqual(['home', 'products', 'products-category', 'product', 'search', 'blog', 'blog-category', 'blog-categories', 'blog-author', 'blog-post', 'blog-post-middle', 'offers', 'gift-cards', 'loyalty-program', 'content-page', 'message', 'cart', 'checkout', 'checkout-success', 'account', 'account-page', 'sign-in', 'sign-up', 'not-found', 'contact', 'feedback', 'withdrawal', 'about', 'vision'])
  })
})

describe('standardPageTypes', () => {
  it('is the anchor alone, but for the cart, and the product page, whose order each design has', () => {
    expect(standardPageTypes('cart', 'demo')).toEqual(['cart_main', 'product_suggestions'])
    expect(standardPageTypes('cart', 'webside')).toEqual(['cart_main', 'product_suggestions'])
    expect(standardPageTypes('message', 'webside')).toEqual(['message_result'])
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
  it('holds for the product, the article, a text, a message and the 404, which come before what a store adds, and for no form, list or search, which come after what a store adds', () => {
    expect(anchorOpensPage('product_main')).toBe(true)
    expect(anchorOpensPage('article')).toBe(true)
    expect(anchorOpensPage('content_text')).toBe(true)
    expect(anchorOpensPage('message_result')).toBe(true)
    expect(anchorOpensPage('cart_main')).toBe(true)
    expect(anchorOpensPage('not_found')).toBe(true)
    expect(anchorOpensPage('gift_card_purchase')).toBe(false)
    expect(anchorOpensPage('offers_listing')).toBe(false)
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
    expect(staticLayoutAddress('gift-cards')).toBe('/gift-cards')
  })

  it('is none for a page no other lists', () => {
    expect(staticLayoutAddress('content-page')).toBeUndefined()
    expect(staticLayoutAddress('message')).toBeUndefined()
    expect(staticLayoutAddress('not-found')).toBeUndefined()
  })
})

describe('a page that leads with its anchor or takes only some sections', () => {
  it('is a message, the checkout, the account, the sign-in and the cart, which takes the products suggested with it too', () => {
    expect(Object.values(PAGE_ANCHORS).filter(anchorLeadsPage)).toEqual(['message_result', 'cart_main', 'checkout_main', 'order_confirmation', 'account_overview', 'account_page', 'auth_form', 'auth_form'])
    expect(Object.keys(STATIC_LAYOUT_ROUTES).filter(layoutAccepts)).toEqual(['message', 'cart', 'checkout', 'checkout-success', 'account', 'account-page', 'sign-in', 'sign-up'])
    expect(layoutAccepts('checkout')).toEqual(PRIVATE_PAGE_SECTIONS)
    expect(layoutAccepts('checkout-success')).toEqual(PRIVATE_PAGE_SECTIONS)
    expect(layoutAccepts('account')).toEqual(PRIVATE_PAGE_SECTIONS)
    expect(layoutAccepts('account-page')).toEqual(PRIVATE_PAGE_SECTIONS)
    expect(layoutAccepts('sign-in')).toEqual(PRIVATE_PAGE_SECTIONS)
    expect(layoutAccepts('sign-up')).toEqual(PRIVATE_PAGE_SECTIONS)
    expect(layoutAccepts('cart')).toEqual([...PRIVATE_PAGE_SECTIONS, 'product_suggestions'])
    expect(layoutAccepts('summer-sale')).toBeUndefined()
  })
})

describe('staticLayoutIndexed', () => {
  it('is true for static routes without noindex, and false for noindex, record and outlet templates', () => {
    expect(staticLayoutIndexed('home')).toBe(true)
    expect(staticLayoutIndexed('offers')).toBe(true)
    expect(staticLayoutIndexed('blog-categories')).toBe(true)
    expect(staticLayoutIndexed('feedback')).toBe(false)
    expect(staticLayoutIndexed('gift-cards')).toBe(false)
    expect(staticLayoutIndexed('search')).toBe(false)
    expect(staticLayoutIndexed('withdrawal')).toBe(false)
    expect(staticLayoutIndexed('product')).toBe(false)
    expect(staticLayoutIndexed('message')).toBe(false)
  })
})
