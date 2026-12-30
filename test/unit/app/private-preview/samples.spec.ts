import { describe, expect, it } from 'vitest'
import { privateSamples, sampleCart, sampleOrder } from '~/private-preview/samples'
import { PRIVATE_PAGES } from '~~/shared/utils/privatePreview'
import type { PrivatePageKey, PrivatePageState } from '~~/shared/utils/privatePreview'
import { zAllAuthAuthenticatedResponse } from '~~/shared/openapi-allauth/zod.gen'
import { zCart, zCartQuote, zCustomerLoyaltySummary, zGetCartShippingResponse, zOrder, zOrderDetail, zOrderStatus, zRecommendationResponse, zShippingOption, zUserDetails } from '~~/shared/openapi/zod.gen'
import { problems } from '~~/test/unit/fixtures/strictSchema'

/**
 * The samples a private page is previewed with answer for Django, so they are
 * held to its schemas: a field that comes, goes or changes fails here, naming
 * it, not as a hole in the editor's preview.
 */
describe.each(['el', 'en'])('the samples in %s', (locale) => {
  const samples = privateSamples('account', locale, 'full')

  it('are what Django would answer', () => {
    expect(problems(zCart, samples.cart)).toEqual([])
    expect(problems(zCartQuote, samples.quote)).toEqual([])
    expect(problems(zGetCartShippingResponse, samples.shippingEstimate)).toEqual([])
    expect(problems(zUserDetails, samples.customer)).toEqual([])
    expect(problems(zRecommendationResponse, samples.suggestions)).toEqual([])
    expect(problems(zCustomerLoyaltySummary, samples.loyalty)).toEqual([])
    expect(problems(zAllAuthAuthenticatedResponse, samples.allAuthSession)).toEqual([])
    expect(samples.shippingOptions.flatMap(option => problems(zShippingOption, option))).toEqual([])
    expect(samples.orders.flatMap(order => problems(zOrder, order))).toEqual([])
    expect(problems(zOrderDetail, samples.order)).toEqual([])
  })

  it('say in the page\'s language that they are samples', () => {
    const word = locale === 'el' ? /δείγμα/i : /sample/i
    const { cart, customer, orders } = samples
    expect(cart.items.map(({ product }) => product.translations[locale as 'el' | 'en']!.name)).toEqual([expect.stringMatching(word), expect.stringMatching(word)])
    expect(`${customer.firstName} ${customer.lastName}`).toMatch(word)
    expect(orders.flatMap(({ items }) => items.map(({ productName }) => productName))).toEqual(Array.from({ length: 4 }, () => expect.stringMatching(word)))
  })

  it.each(zOrderStatus.options)('have an order that is %s', (status) => {
    const order = sampleOrder(locale, { status })
    expect(problems(zOrder, order)).toEqual([])
    expect(order.status).toBe(status)
  })
})

it('add up: the lines, the cart and the quote', () => {
  const { cart, quote } = privateSamples('cart', 'el', 'full')
  expect(cart.items.map(({ totalPrice }) => totalPrice)).toEqual([24.8, 24.8])
  expect([cart.totalPrice, cart.totalVatValue, cart.totalItems]).toEqual([49.6, 9.6, 3])
  expect([quote.itemsSubtotal, quote.amountDue, quote.expectedTotal?.amount]).toEqual([49.6, 52.6, 5260])
})

it('have an empty cart', () => {
  const cart = sampleCart([])
  expect(problems(zCart, cart)).toEqual([])
  expect([cart.items, cart.totalPrice, cart.totalItems]).toEqual([[], 0, 0])
})

it('have a cart in each state it is shown in, with a quote of the same lines', () => {
  const sold = (state: PrivatePageState) => {
    const { cart, quote, suggestions } = privateSamples('cart', 'el', state)
    expect(quote.itemsSubtotal).toBe(cart.payableTotal)
    return { surface: suggestions.surface, lines: cart.items!.map(({ quantity, availableQuantity }) => [quantity, availableQuantity]) }
  }
  expect(sold('full')).toEqual({ surface: 'cart', lines: [[2, 20], [1, 20]] })
  expect(sold('empty')).toEqual({ surface: 'empty_cart', lines: [] })
  expect(sold('sold-out')).toEqual({ surface: 'cart', lines: [[2, 1], [1, 0]] })
})

it('seat a customer on the account alone, and a guest on every other page', () => {
  const seated = (Object.keys(PRIVATE_PAGES) as PrivatePageKey[]).filter(key => privateSamples(key, 'el', 'full').session.user)
  expect(seated).toEqual(['account', 'account-page'])
})
