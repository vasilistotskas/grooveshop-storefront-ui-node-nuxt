/// <reference types="vite/client" />
/**
 * A route whose Django endpoint belongs to a store feature answers 404
 * itself while the store has it off (`requireStoreFeature`): Django is not
 * asked, so a stranger walking the routes logs no `feature_gate:refused` as
 * the storefront's own.
 *
 * Every cached route is in one of the two lists below, so a new one is
 * sorted into one the day it is added. A route that is not cached joins
 * `UNCACHED`; `source-rules/gated-routes.spec.ts` fails one without the call.
 */
import { describe, expect, it } from 'vitest'
import type { EventHandler } from 'h3'
import { backend, callRoute, testSession } from '~~/test/helpers/nitro'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'

const sources = import.meta.glob<string>('/server/{api,routes}/**/*.ts', { query: '?raw', import: 'default', eager: true })
const modules = import.meta.glob<{ default: EventHandler }>('/server/api/**/*.ts')

interface Gated {
  /** Under `server/api`, without `.get.ts`. */
  file: string
  url: string
  /** The route pattern, when the file names params. */
  route?: string
  /** What the store needs on, all of them, as Django gates the endpoint. */
  needs: StoreFeatureName[]
}

const GATED: Gated[] = [
  { file: 'blog/authors/index', url: '/api/blog/authors', needs: ['blog'] },
  { file: 'blog/authors/[id]/index', route: '/api/blog/authors/:id', url: '/api/blog/authors/1', needs: ['blog'] },
  { file: 'blog/authors/[id]/posts', route: '/api/blog/authors/:id/posts', url: '/api/blog/authors/1/posts', needs: ['blog'] },
  { file: 'blog/categories/index', url: '/api/blog/categories', needs: ['blog'] },
  { file: 'blog/categories/[id]/index', route: '/api/blog/categories/:id', url: '/api/blog/categories/1', needs: ['blog'] },
  { file: 'blog/categories/[id]/posts', route: '/api/blog/categories/:id/posts', url: '/api/blog/categories/1/posts', needs: ['blog'] },
  { file: 'blog/posts/index', url: '/api/blog/posts', needs: ['blog'] },
  { file: 'blog/posts/[id]/index', route: '/api/blog/posts/:id', url: '/api/blog/posts/1', needs: ['blog'] },
  { file: 'blog/posts/[id]/related-posts', route: '/api/blog/posts/:id/related-posts', url: '/api/blog/posts/1/related-posts', needs: ['blog'] },
  { file: 'blog/tags/index', url: '/api/blog/tags', needs: ['blog'] },
  { file: 'search/blog-posts', url: '/api/search/blog-posts?query=a', needs: ['blog'] },
  { file: 'blog/comments/index', url: '/api/blog/comments', needs: ['blogComments'] },
  { file: 'blog/posts/[id]/comments', route: '/api/blog/posts/:id/comments', url: '/api/blog/posts/1/comments', needs: ['blogComments'] },
  { file: 'loyalty/tiers', url: '/api/loyalty/tiers', needs: ['loyalty'] },
  { file: 'promotions/index', url: '/api/promotions', needs: ['promotions'] },
  { file: 'promotions/product/[product_id]', route: '/api/promotions/product/:product_id', url: '/api/promotions/product/1', needs: ['promotions'] },
  { file: 'subscriptions/newsletter', url: '/api/subscriptions/newsletter', needs: ['newsletter'] },
  { file: 'products/index', url: '/api/products', needs: ['catalogue'] },
  { file: 'products/search', url: '/api/products/search?query=a', needs: ['catalogue'] },
  { file: 'products/[id]/index', route: '/api/products/:id', url: '/api/products/1', needs: ['catalogue'] },
  { file: 'products/[id]/images', route: '/api/products/:id/images', url: '/api/products/1/images', needs: ['catalogue'] },
  { file: 'products/[id]/variants', route: '/api/products/:id/variants', url: '/api/products/1/variants', needs: ['catalogue'] },
  { file: 'products/[id]/reviews', route: '/api/products/:id/reviews', url: '/api/products/1/reviews', needs: ['catalogue', 'productReviews'] },
  { file: 'products/[id]/price-history', route: '/api/products/:id/price-history', url: '/api/products/1/price-history', needs: ['catalogue', 'priceHistory'] },
  { file: 'products/[id]/recommendations', route: '/api/products/:id/recommendations', url: '/api/products/1/recommendations', needs: ['productSuggestions'] },
  { file: 'recommendations', url: '/api/recommendations?surface=cart', needs: ['productSuggestions'] },
  { file: 'products/attributes/index', url: '/api/products/attributes', needs: ['catalogue'] },
  { file: 'products/attributes/values/index', url: '/api/products/attributes/values', needs: ['catalogue'] },
  { file: 'products/brands/all', url: '/api/products/brands/all', needs: ['catalogue'] },
  { file: 'products/categories/index', url: '/api/products/categories', needs: ['catalogue'] },
  { file: 'products/categories/all', url: '/api/products/categories/all', needs: ['catalogue'] },
  { file: 'products/categories/[id]/index', route: '/api/products/categories/:id', url: '/api/products/categories/1', needs: ['catalogue'] },
  { file: 'search/trending', url: '/api/search/trending', needs: ['catalogue'] },
]

/** Cached routes of no feature: Django serves them to every store. */
const UNGATED = [
  '_internal/swr-tenant-probe',
  'builder/navigation',
  'content-pages/[slug]',
  'content-pages/index',
  'countries/index',
  'pay-way/index',
  'regions/index',
  'settings/public',
  'shipping/free-shipping-info',
  'shipping/lockers/[provider]',
  'shipping/options',
  'shipping/policy',
  'shipping/product/[product_id]',
  'tenant/legal-identity',
  'texts/overrides',
]

/**
 * The routes Nitro does not cache: the file under `server/api` (without
 * `.ts`) and what the store needs on. Each asks before anything else, so an
 * empty request is enough to see the answer. `cart/index`, `search/index` and
 * a product review ask further in, below.
 */
const UNCACHED: Array<[string, StoreFeatureName[]]> = [
  ['analytics/recommendation-event.post', ['productSuggestions']],
  ['b2b/prices.get', ['wholesale']],
  ['b2b/profile.get', ['wholesale']],
  ['b2b/profile.put', ['wholesale']],
  ['blog/comments/[id]/index.delete', ['blogComments']],
  ['blog/comments/[id]/index.put', ['blogComments']],
  ['blog/comments/[id]/like.delete', ['blogComments']],
  ['blog/comments/[id]/like.put', ['blogComments']],
  ['blog/comments/[id]/replies.get', ['blogComments']],
  ['blog/comments/index.post', ['blogComments']],
  ['blog/comments/liked-comments.post', ['blogComments']],
  ['blog/posts/[id]/like.delete', ['blog']],
  ['blog/posts/[id]/like.put', ['blog']],
  ['blog/posts/[id]/update-view-count.post', ['blog']],
  ['blog/posts/liked-posts.post', ['blog']],
  ['cart/agent-token.post', ['cart']],
  ['cart/checkout-reminder.delete', ['cart']],
  ['cart/checkout-reminder.post', ['cart']],
  ['cart/claim.post', ['cart']],
  ['cart/coupon.delete', ['cart', 'promotions']],
  ['cart/coupon.post', ['cart', 'promotions']],
  ['cart/coupons.get', ['cart', 'promotions']],
  ['cart/index.delete', ['cart']],
  ['cart/items/[id]/index.delete', ['cart']],
  ['cart/items/[id]/index.put', ['cart']],
  ['cart/items/index.post', ['cart']],
  ['cart/quote.post', ['cart']],
  ['cart/release-reservations.post', ['cart']],
  ['cart/reserve-stock.post', ['cart']],
  ['orders/index.post', ['cart']],
  ['contact/attachment.post', ['contactAttachments']],
  ['feedback/index.post', ['feedback']],
  ['giftcard/check.post', ['giftCards']],
  ['giftcard/mine.get', ['giftCards']],
  ['giftcard/purchase.post', ['giftCards']],
  ['loyalty/product/[id]/points.get', ['loyalty']],
  ['loyalty/product/points.get', ['loyalty']],
  ['loyalty/referral.get', ['loyalty']],
  ['loyalty/streak/badge.put', ['loyalty']],
  ['loyalty/streak/read.post', ['loyalty']],
  ['loyalty/summary.get', ['loyalty']],
  ['loyalty/transactions.get', ['loyalty']],
  ['meta-capi/view-content.post', ['catalogue']],
  ['products/[id]/update-view-count.post', ['catalogue']],
  ['notification/push/devices/[id]/index.delete', ['webPush']],
  ['notification/push/devices/index.post', ['webPush']],
  ['notification/push/subscribe.post', ['webPush']],
  ['products/alerts/[id]/index.delete', ['productAlerts']],
  ['products/alerts/index.get', ['productAlerts']],
  ['products/alerts/index.post', ['productAlerts']],
  ['products/favourites/[id]/index.delete', ['favourites']],
  ['products/favourites/favourites-by-products.post', ['favourites']],
  ['products/favourites/index.get', ['favourites']],
  ['products/favourites/index.post', ['favourites']],
  ['products/reviews/[id]/index.delete', ['productReviews']],
  ['products/reviews/[id]/index.patch', ['productReviews']],
  ['products/reviews/index.get', ['productReviews']],
  ['products/reviews/index.post', ['productReviews']],
  ['subscriptions/newsletter.post', ['newsletter']],
  ['subscriptions/topics/[id]/subscribe.post', ['newsletter']],
  ['subscriptions/topics/index.get', ['newsletter']],
  ['subscriptions/user/[id]/index.delete', ['newsletter']],
  ['subscriptions/user/index.get', ['newsletter']],
  ['user/account/[id]/favourite-products.get', ['favourites']],
  ['user/account/[id]/liked-blog-posts.get', ['blog']],
  ['user/account/[id]/product-reviews.get', ['accountReviews']],
]

/** `cart/items/[id]/index.put` as its method, route pattern and a URL it matches. */
function requestOf(file: string) {
  const method = file.split('.').at(-1)!.toUpperCase()
  const path = `/api/${file.replace(/\.[a-z]+$/, '').replace(/\/index$/, '')}`
  return { method, route: path.replace(/\[([a-z_]+)\]/g, ':$1'), url: path.replace(/\[[a-z_]+\]/g, '1') }
}

async function send(file: string, off: StoreFeatureName[]) {
  const { default: handler } = await modules[`/server/api/${file}.ts`]!()
  const { method, route, url } = requestOf(file)
  return callRoute(handler, { route, url, method, context: { tenant: storeWithFeatures(off) } })
}

async function ask({ file, route, url }: Pick<Gated, 'file' | 'route' | 'url'>, off: StoreFeatureName[]) {
  const { default: handler } = await modules[`/server/api/${file}.get.ts`]!()
  return callRoute(handler, { route: route ?? url.split('?')[0]!, url, context: { tenant: storeWithFeatures(off) } })
}

describe('cached routes of a store feature', () => {
  it('sorts every cached route into one list or the other', () => {
    const cached = Object.keys(sources)
      .filter(file => /\bdefineCachedRoute\s*\(/.test(sources[file]!))
      .map(file => file.replace(/^\/server\/(api|routes)\/|\.get\.ts$/g, ''))

    expect(cached.sort()).toEqual([...GATED.map(entry => entry.file), ...UNGATED].sort())
  })

  it.each(GATED.flatMap(entry => entry.needs.map(off => ({ ...entry, off }))))(
    '$file answers 404 without asking Django while $off is off',
    async ({ off, ...entry }) => {
      const response = await ask(entry, [off])

      expect(response.status).toBe(404)
      expect(backend.requests).toEqual([])
    },
  )

  it.each(GATED)('$file asks Django with the feature on', async (entry) => {
    backend.reply({})

    await ask(entry, [])

    expect(backend.requests.length).toBeGreaterThan(0)
  })

  it('asks Django for the blog\'s trending searches without a catalogue', async () => {
    backend.reply([])

    await ask({ file: 'search/trending', url: '/api/search/trending?contentType=blog' }, ['catalogue'])

    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/search/trending')
  })
})

describe('routes of a store feature that are not cached', () => {
  it.each(UNCACHED.flatMap(([file, needs]) => needs.map(off => ({ file, off }))))(
    '$file answers 404 without asking Django while $off is off',
    async ({ file, off }) => {
      const response = await send(file, [off])

      expect(response.status).toBe(404)
      expect(backend.requests).toEqual([])
    },
  )

  // Or the 404 above could be the route's own answer to an empty request.
  it.each(UNCACHED.map(([file]) => ({ file })))('$file answers something else with its features on', async ({ file }) => {
    backend.reply({})

    expect((await send(file, [])).status).not.toBe(404)
  })

  it('answers "no review" without asking Django while reviews are off', async () => {
    testSession.set({ user: { id: 1 }, secure: { accessToken: 'knox-1' } })

    const response = await send('products/reviews/[id]/user-product-review.get', ['productReviews'])

    expect(response.status).toBe(204)
    expect(backend.requests).toEqual([])
  })

  it('refuses the product search of a store without a catalogue', async () => {
    const { default: handler } = await modules['/server/api/search/index.get.ts']!()

    const response = await callRoute(handler, { route: '/api/search', url: '/api/search?query=a', context: { tenant: storeWithFeatures(['catalogue']) } })

    expect(response.status).toBe(404)
    expect(backend.requests).toEqual([])
  })

  it('refuses to load a cart the store no longer takes orders with', async () => {
    const { default: handler } = await modules['/server/api/cart/index.get.ts']!()

    const response = await callRoute(handler, { route: '/api/cart', url: '/api/cart', headers: { cookie: 'cart-id=9e1a5f0e-7c3b-4d5e-9f6a-1b2c3d4e5f60' }, context: { tenant: storeWithFeatures(['cart']) } })

    expect(response.status).toBe(404)
    expect(backend.requests).toEqual([])
  })
})
