import { describe, it, expect } from 'vitest'
import {
  cartContentIds,
  cartGa4Items,
  cartOpenAIContents,
  cartTikTokContents,
  ga4ItemFromOrderLine,
  ga4ItemFromProduct,
  purchaseGa4Items,
} from '~/utils/checkoutAnalytics'
import { makeCart } from '~~/test/fixtures/cart'
import { makeAnalyticsPurchase, makeOrderItem } from '~~/test/fixtures/order'
import { makeProduct } from '~~/test/fixtures/product'

/**
 * Two lines: product 1 at a discounted final price (so `finalPrice`
 * and the net `price` differ), and product 2 twice at full price.
 */
const cart = makeCart({
  items: [
    { id: 1, quantity: 1, product: { id: 1, price: 100, discountPercent: 10, brandName: 'Acme' } },
    { id: 2, quantity: 2, product: { id: 2, price: 50 } },
  ],
})

describe('checkout analytics item mappers', () => {
  it('lists the product ids for Meta, skipping a line without one', () => {
    const withBrokenLine = makeCart({ items: [{ id: 1 }, { id: 2 }] })
    ;(withBrokenLine.items[1]!.product as { id?: number }).id = undefined

    expect(cartContentIds(cart)).toEqual(['1', '2'])
    expect(cartContentIds(withBrokenLine)).toEqual(['1'])
  })

  it('prices TikTok contents at the final (VAT-in, discounted) unit price', () => {
    expect(cartTikTokContents(cart)).toEqual([
      { contentId: '1', quantity: 1, price: 114 },
      { contentId: '2', quantity: 2, price: 62 },
    ])
  })

  it('maps GA4 cart items with active-locale name, optional brand, and final unit price', () => {
    expect(cartGa4Items(cart, 'el')).toEqual([
      { item_id: '1', item_name: 'Προϊόν 1', item_brand: 'Acme', quantity: 1, price: 114 },
      { item_id: '2', item_name: 'Προϊόν 2', quantity: 2, price: 62 },
    ])
    expect(cartGa4Items(cart, 'en')).toEqual([
      { item_id: '1', item_name: 'Product 1', item_brand: 'Acme', quantity: 1, price: 114 },
      { item_id: '2', item_name: 'Product 2', quantity: 2, price: 62 },
    ])
  })

  it('maps GA4 order lines with the snapshotted product name, price, and optional brand', () => {
    const line1 = makeOrderItem({
      id: 10,
      product: makeProduct({ id: 10, brandName: 'GrooveBrand' }),
      productName: 'Snapshotted Name',
      price: 25,
      quantity: 3,
    })
    const line2 = makeOrderItem({
      id: 11,
      product: makeProduct({ id: 11 }),
      productName: '',
      price: 15,
      quantity: 1,
    })

    expect(ga4ItemFromOrderLine(line1, 'el')).toEqual({
      item_id: '10',
      item_name: 'Snapshotted Name',
      item_brand: 'GrooveBrand',
      price: 25,
      quantity: 3,
    })
    // A purchase's prices and discounts are Django's figures (net of VAT,
    // discounted); the line of the same product describes the item.
    const figures = makeAnalyticsPurchase({
      value: 72.58,
      tax: 17.42,
      shipping: 0,
      items: [
        { itemId: '10', itemName: 'Snapshotted Name', quantity: 3, price: 20.16, discount: 4.03 },
        { itemId: '11', itemName: 'Product 11', quantity: 1, price: 12.1 },
      ],
    })
    expect(purchaseGa4Items(figures, [line1, line2], 'en')).toEqual([
      { item_id: '10', item_name: 'Snapshotted Name', item_brand: 'GrooveBrand', price: 20.16, discount: 4.03, quantity: 3 },
      { item_id: '11', item_name: 'Product 11', price: 12.1, quantity: 1 },
    ])
  })

  it('maps a GA4 product with active-locale name, optional brand, and effective price', () => {
    const product = makeProduct({ id: 9, price: 50, brandName: 'Studio', effectivePrice: 55 })

    expect(ga4ItemFromProduct(product, 'en')).toEqual({
      item_id: '9',
      item_name: 'Product 9',
      item_brand: 'Studio',
      price: 55,
      quantity: 1,
    })
    expect(ga4ItemFromProduct(product, 'el', { name: 'Custom Display Name', price: 49, quantity: 2 })).toEqual({
      item_id: '9',
      item_name: 'Custom Display Name',
      item_brand: 'Studio',
      price: 49,
      quantity: 2,
    })
  })

  it('sends OpenAI contents without a price', () => {
    expect(cartOpenAIContents(cart)).toEqual([
      { id: '1', contentType: 'product', quantity: 1 },
      { id: '2', contentType: 'product', quantity: 2 },
    ])
  })

  it('falls back to the net price when the product carries no final price', () => {
    const netOnly = makeCart({ items: [{ product: { id: 7, price: 40 } }] })
    ;(netOnly.items[0]!.product as { finalPrice?: number }).finalPrice = undefined

    expect(cartGa4Items(netOnly, 'el')).toEqual([{ item_id: '7', item_name: 'Προϊόν 7', quantity: 1, price: 40 }])
    expect(cartTikTokContents(netOnly)).toEqual([{ contentId: '7', quantity: 1, price: 40 }])
  })

  it.each([
    ['no cart', null],
    ['an empty cart', makeCart({ items: [] })],
  ])('maps %s to no items', (_case, empty) => {
    expect(cartContentIds(empty)).toEqual([])
    expect(cartTikTokContents(empty)).toEqual([])
    expect(cartGa4Items(empty, 'el')).toEqual([])
    expect(cartOpenAIContents(empty)).toEqual([])
  })
})
