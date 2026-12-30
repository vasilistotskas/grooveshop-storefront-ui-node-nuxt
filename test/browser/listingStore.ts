import type { IncomingMessage, ServerResponse } from 'node:http'
import type { BuilderNode } from '../../shared/types/builder'
import { FIXTURE_TIMESTAMP, makePricePerUnit } from '../fixtures/product'
import { makeAttribute, makeAttributeValue, makeBlogPostSearchHit, makeBlogPostSearchResponse, makeBrand, makeCategory, makeCategoryDetail, makeProductSearchHit, makeProductSearchResponse } from '../fixtures/productFilters'
import { sendJson } from '../helpers/e2e'
import { realBlocks } from '../helpers/realBlocks'
import { productStoreUpstream } from './productStore'
import { sendSavedPage, wordOf } from './store'

/**
 * Django's side of the pages that list products for the `browser` project:
 * thirty products in two categories and two brands, a search that filters,
 * sorts and pages them, and the pages as stores saved them, by the first word
 * of the store's host (`wordOf`).
 */
const PICTURE = { mainImagePath: 'media/store/uploads/picture.jpg', mainImageWidth: 1200, mainImageHeight: 900 }

const CATEGORIES = [
  makeCategory({ id: 1, name: { el: 'Φορτιστές', en: 'Chargers' }, slug: 'chargers', recursiveProductCount: 15 }),
  makeCategory({ id: 2, name: { el: 'Καλώδια', en: 'Cables' }, slug: 'cables', recursiveProductCount: 15 }),
]
export const CATEGORY_TEXTS = { intro: 'Όλα για τη φόρτιση.', footer: 'Πώς διαλέγεις φορτιστή' }
const WRITTEN = makeCategoryDetail(CATEGORIES[0]!, { description: `<p>${CATEGORY_TEXTS.intro}</p>`, footerText: `<h2>${CATEGORY_TEXTS.footer}</h2><p>Με βάση τα watt.</p>` })

/** Odd ones are chargers, even ones cables, half of each of brand 1 (1, 4, 5, 8, 9...); the price is ten times the id. */
const PRODUCTS = Array.from({ length: 30 }, (_, index) => index + 1).map((id) => {
  const charger = id % 2 === 1
  return {
    category: charger ? 1 : 2,
    brand: id % 4 < 2 ? 1 : 2,
    price: id * 10,
    hit: makeProductSearchHit({
      id,
      ...PICTURE,
      name: `${charger ? 'Φορτιστής' : 'Καλώδιο'} ${id}`,
      finalPrice: id * 10,
      brandName: `Μάρκα ${charger ? 1 : 2}`,
      stock: id % 7 === 0 ? 0 : 10,
      createdAt: FIXTURE_TIMESTAMP,
      ...(id % 3 === 0 && { priorPrice: id * 12, announcedDiscountPercent: 16, reviewAverage: 9, reviewCount: 4, pricePerUnit: makePricePerUnit(id * 10, { priorPrice: id * 12 }) }),
      // A long one: 1.250,00 € a piece and more.
      ...(id % 3 === 1 && { pricePerUnit: makePricePerUnit(id * 1250, { quantity: 1, unit: 'piece' }) }),
    }),
  }
})
const POSTS = [1, 2].map(id => makeBlogPostSearchHit({ id, title: `Οδηγός φόρτισης ${id}`, mainImagePath: PICTURE.mainImagePath }))

const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
const numbers = (value: string | null) => value?.split(',').filter(Boolean).map(Number)

function searchProducts(query: URLSearchParams) {
  const [categories, brands, max] = [numbers(query.get('categories')), numbers(query.get('brands')), query.get('price_max')]
  const words = plain(query.get('query') ?? '')
  const found = PRODUCTS
    .filter(({ category }) => !categories || categories.includes(category))
    .filter(({ brand }) => !brands || brands.includes(brand))
    .filter(({ price }) => max === null || price <= Number(max))
    .filter(({ hit }) => plain(hit.name!).includes(words))
  if (query.get('sort')?.includes('rice')) found.sort((a, b) => query.get('sort')!.startsWith('-') ? b.price - a.price : a.price - b.price)
  const [offset, limit] = [Number(query.get('offset') ?? 0), Number(query.get('limit') ?? 20)]
  const counts = (of: 'category' | 'brand') => Object.fromEntries([1, 2].map(id => [id, found.filter(product => product[of] === id).length]))
  return makeProductSearchResponse({
    offset,
    limit,
    estimatedTotalHits: found.length,
    results: found.slice(offset, offset + limit).map(({ hit }) => hit),
    facetDistribution: { category: counts('category'), brand: counts('brand'), attributeValues: { 1: found.length } },
    facetStats: { effectivePrice: { min: 10, max: 300 }, likesCount: { min: 0, max: 10 }, viewCount: { min: 0, max: 100 } },
  })
}

function searchPosts(query: URLSearchParams) {
  const found = POSTS.filter(({ title }) => plain(title!).includes(plain(query.get('query') ?? '').slice(0, 5)))
  return makeBlogPostSearchResponse({ estimatedTotalHits: found.length, results: found.slice(0, Number(query.get('limit') ?? 3)) })
}

const ANSWERS: Record<string, (query: URLSearchParams) => unknown> = {
  '/search/product': searchProducts,
  '/search/blog/post': searchPosts,
  '/search/trending': () => ({ windowHours: 24, contentType: 'product', languageCode: 'el', results: [{ query: 'καλώδιο', count: 9 }] }),
  '/product/category': () => listOf(CATEGORIES),
  '/product/category/all': () => CATEGORIES,
  '/product/category/1': () => WRITTEN,
  '/product/category/2': () => makeCategoryDetail(CATEGORIES[1]!),
  '/product/brand/all': () => [1, 2].map(id => makeBrand({ id })),
  '/product/attribute': () => listOf([makeAttribute({ id: 1, name: { el: 'Ισχύς', en: 'Power' }, valuesCount: 1 })]),
  '/product/attribute/value': () => listOf([makeAttributeValue({ id: 1, attribute: 1, value: { el: '65W', en: '65W' }, usageCount: 30 })]),
}
const listOf = <T>(results: T[]) => ({ count: results.length, links: { next: null, previous: null }, totalPages: 1, pageSize: 100, pageTotalResults: results.length, page: 1, results })

/** The pages with a list of products in them, each at an address that has results. */
export const LISTINGS = {
  'products': { address: '/products', anchor: 'product_listing' },
  'products-category': { address: '/products/category/1/chargers', anchor: 'product_listing' },
  'search': { address: `/search?query=${encodeURIComponent('φορτιστής')}`, anchor: 'search_results' },
} as const
export type Listing = keyof typeof LISTINGS

/** The token of a share link, which holds each listing page with a section of the store under its list. */
export const SHARE_TOKEN = 'share-token-for-tests-0000'

export const STORE_TEXT = 'Ενότητα του καταστήματος'
export const HERO_HEADING = 'Τίτλος του καταστήματος'
const section = (type: string, settings: Record<string, unknown> = {}): BuilderNode => ({ type, settings })
const text = section('rich_text@1', { content: `<p>${STORE_TEXT}</p>` })
const hero = (heading: string) => section(`hero_banner@${realBlocks.find(({ type }) => type === 'hero_banner')!.version}`, { heading })

/** A page as a store saved it, by its anchor: its sections, or the status of a read without them. */
export const savedWith = (anchor: (version?: number) => BuilderNode) => ({
  never: 404,
  unreadable: 503,
  empty: {},
  without: { text },
  newer: { text, anchor: anchor(99) },
  hidden: { text, anchor: { ...anchor(), disabled: true } },
  twice: { anchor: anchor(), text, again: anchor() },
  asis: { anchor: anchor() },
  /** The working parts of other pages, which only a broken document holds. */
  strangers: { product: section('product_main@1'), form: section('contact_form@1'), other: section(`${anchor().type.startsWith('search_results') ? 'product_listing' : 'search_results'}@1`), text, anchor: anchor() },
  heroes: { hero: hero(HERO_HEADING), second: hero(`${HERO_HEADING} 2`), anchor: anchor(), text },
  below: { hero: hero(HERO_HEADING), anchor: anchor(), text },
  ...Object.fromEntries(['setup', 'await', 'render'].map(failure => [`fails-${failure}`, { failing: hero(failure), anchor: anchor(), text }])),
}) satisfies Record<string, Record<string, BuilderNode> | number>
export type Saved = keyof ReturnType<typeof savedWith>
export const SAVED = Object.keys(savedWith(() => text)) as Saved[]

/** The listing pages' reads, and for the rest the product's page's and the store's own. */
export function listingStoreUpstream(req: IncomingMessage, res: ServerResponse, url: URL): void {
  const path = url.pathname.replace('/api/v1', '')
  const listing = path.match(/^\/builder\/published\/(.+)$/)?.[1]
  if (listing && Object.hasOwn(LISTINGS, listing)) {
    const { anchor } = LISTINGS[listing as Listing]
    return sendSavedPage(res, listing, savedWith((version = 1) => section(`${anchor}@${version}`))[wordOf(req) as Saved] ?? 404)
  }
  const shared = path.match(/^\/builder\/preview\/[^/]+\/(.+)$/)?.[1]
  if (shared && Object.hasOwn(LISTINGS, shared)) {
    return sendSavedPage(res, shared, { list: section(`${LISTINGS[shared as Listing].anchor}@1`), text })
  }
  const answer = ANSWERS[path]
  if (!answer) return productStoreUpstream(req, res, url)
  sendJson(res, answer(url.searchParams))
}
