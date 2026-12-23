/// <reference types="vite/client" />
/**
 * A cached route whose Django endpoint belongs to a store feature answers
 * 404 itself while the store has it off (`requireStoreFeature`): Django is
 * not asked, so a stranger walking the routes neither reaches it without
 * their own headers nor logs a `feature_gate:refused` in the store's name.
 *
 * Every cached route is in one of the two lists below, so a new one is
 * sorted into one the day it is added.
 */
import { describe, expect, it } from 'vitest'
import type { EventHandler } from 'h3'
import { backend, callRoute } from '~~/test/helpers/nitro'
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
