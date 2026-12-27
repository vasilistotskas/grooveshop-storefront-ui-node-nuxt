import type { IncomingMessage, ServerResponse } from 'node:http'
import type { BuilderNode } from '../../shared/types/builder'
import type { ProductAttribute, ProductRetrieve, ProductVariantsResponse, RecommendationResponse } from '../../shared/openapi/types.gen'
import { FIXTURE_TIMESTAMP, fixtureUuid, makePricePerUnit, makeProduct, makeProductReview, makeProductSafety, makeReviewAnswer } from '../fixtures/product'
import type { ProductOverrides } from '../fixtures/product'
import { makeProductShipping } from '../fixtures/productShipping'
import { makeProductPromotion } from '../fixtures/promotion'
import { sendJson } from '../helpers/e2e'
import { browserStoreUpstream, sendSavedPage, wordOf } from './store'
import { realBlocks } from '../helpers/realBlocks'

/**
 * Django's side of the product page for the `browser` project: a few
 * products, one a state of the page, and the page as stores saved it. Which
 * page a store saved is in its host (`without.webside.localhost`), because a
 * server keeps a store's page once it read it.
 */
const PICTURE = { mainImagePath: 'media/store/uploads/picture.jpg', mainImageWidth: 1200, mainImageHeight: 900 }
const WORDS = 'Ελαφρύ, ανθεκτικό και έτοιμο για κάθε μέρα. '

const REVIEWED = { reviewAverage: 9, reviewCount: 2 }
const colour = (valueId: number, value: string): ProductAttribute =>
  ({ id: valueId, attributeId: 1, attributeName: 'Χρώμα', isVariant: true, schemaProperty: 'color', attributeValueId: valueId, value, createdAt: FIXTURE_TIMESTAMP })

const product = (id: number, overrides: ProductOverrides = {}): ProductRetrieve => {
  const made = makeProduct({
    id,
    ...PICTURE,
    brandName: 'Volt',
    potentialPoints: 24,
    attributes: [id === 1 ? colour(1, 'Μαύρο') : colour(2, 'Λευκό')],
    ...overrides,
  })
  const described = (row: object | undefined) => ({ ...row, description: `<p>${WORDS.repeat(6)}</p><ul><li>Πρώτο</li><li>Δεύτερο</li></ul>` })
  return {
    ...made,
    active: true,
    stock: made.stock!,
    translations: { el: described(made.translations.el), en: described(made.translations.en) },
    priceDropAlertsEnabled: true,
    ratingDistribution: made.reviewCount > 0 ? [{ rate: 10, count: 1 }, { rate: 8, count: 1 }] : [],
    productSafety: makeProductSafety(),
  } as ProductRetrieve
}

/** The states of a product page, each at the address of its product. */
export const PRODUCTS = {
  offered: product(1, { ...REVIEWED, discountPercent: 20, priorPrice: 62, announcedDiscountPercent: 20, pricePerUnit: makePricePerUnit(52, { priorPrice: 62 }), variantGroup: 1, variantGroupTitle: 'Σειρά' }),
  soldOut: product(2, { ...REVIEWED, stock: 0, pricePerUnit: makePricePerUnit(62, { quantity: 500, unit: 'g' }) }),
  plain: product(3),
}
export type ProductState = keyof typeof PRODUCTS
/** What the first product costs with the code of its offer. */
const OFFERED_WITH_CODE = { minQuantity: null, standing: 'PRICE' as const, price: 46.8, priorPrice: 52, announcedDiscountPercent: 10, pricePerUnit: makePricePerUnit(46.8, { priorPrice: 52 }) }
export const productAddress = (state: ProductState) => `/products/${PRODUCTS[state].id}/${PRODUCTS[state].slug}`

export const STORE_TEXT = 'Ενότητα του καταστήματος'
export const HERO_HEADING = 'Τίτλος του καταστήματος'
const heroBanner = realBlocks.find(({ type }) => type === 'hero_banner')!
const section = (type: string, settings: Record<string, unknown> = {}): BuilderNode => ({ type, settings })
const text = section('rich_text@1', { content: `<p>${STORE_TEXT}</p>` })
const main = (version = 1, extras: Partial<BuilderNode> = {}): BuilderNode =>
  ({ ...section(`product_main@${version}`), blocks: { 'main-extras': { ...section('element_group@1'), ...extras } }, blockOrder: ['main-extras'] })
const badge = section(`badge@${realBlocks.find(({ type }) => type === 'badge')!.version}`, { label: 'Νέο' })
const hero = (heading: string) => section(`hero_banner@${heroBanner.version}`, { heading })

/** The page as a store saved it, by the first word of its host: its sections, or the status of a read without them. */
export const SAVED = {
  'never': 404,
  'unreadable': 503,
  'empty': {},
  'without': { text },
  'newer': { text, main: main(99) },
  'hidden': { text, main: { ...main(), disabled: true } },
  'twice': { main: main(), text, again: main() },
  /** The working parts of other pages, which only a broken document holds. */
  'strangers': { listing: section('product_listing@1'), search: section('search_results@1'), form: section('contact_form@1'), text, main: main() },
  'below': { hero: hero(HERO_HEADING), main: main(), reviews: section('product_reviews@1'), text },
  'bare': { main: main(), text },
  'fails-slot': { main: main(1, { blocks: { badge }, blockOrder: ['badge'] }), text },
  ...Object.fromEntries(['setup', 'await', 'render'].map(failure => [`fails-${failure}`, { failing: hero(failure), main: main(), reviews: section('product_reviews@1'), text }])),
} as const satisfies Record<string, Record<string, BuilderNode> | number>

/** The store's answer to the first review: written in the page's other language, changed since, long enough to be cut. */
export const ANSWER = makeReviewAnswer({
  text: `Thank you for <b>your</b> words.\n${'We sent the maker your remark. '.repeat(12).trim()}`,
  language: 'en',
  storeName: 'Volt',
  createdAt: '2026-12-20T10:00:00+02:00',
  editedAt: '2026-12-21T10:00:00+02:00',
})
export const REVIEWS = [makeProductReview({ id: 1, rate: 10, answer: ANSWER }), makeProductReview({ id: 2, rate: 8, answer: null })]

const page = <T>(results: T[]) => ({ count: results.length, links: { next: null, previous: null }, totalPages: 1, pageSize: 100, pageTotalResults: results.length, page: 1, results })

const image = (id: number, productId: number) => ({
  id,
  uuid: fixtureUuid(2, id),
  product: productId,
  image: `http://static.localhost/${PICTURE.mainImagePath}`,
  altText: '',
  isMain: id === 1,
  sortOrder: id,
  createdAt: FIXTURE_TIMESTAMP,
  translations: {},
  ...PICTURE,
  mainImagePath: `media/store/uploads/picture-${id}.jpg`,
})

const VARIANTS: ProductVariantsResponse = {
  axes: [{ id: 1, name: 'Χρώμα', schemaProperty: 'color', values: [{ id: 1, value: 'Μαύρο' }, { id: 2, value: 'Λευκό' }] }],
  variants: [PRODUCTS.offered, PRODUCTS.soldOut].map(variant => ({ ...variant, discountPercent: 0, attributeValues: variant.attributes })),
}
const SUGGESTIONS: RecommendationResponse = {
  surface: 'pdp',
  items: [11, 12, 13, 14].map(id => ({ product: makeProduct({ id, ...PICTURE, pricePerUnit: makePricePerUnit(62, { quantity: 40, unit: 'wash' }) }), reason: { strategy: 'category', relationType: null, score: 1 } })),
}

/** What Django answers the reads of a product's page with, by path. */
function answerOf(path: string): unknown {
  const id = Number(path.match(/\/product\/(\d+)/)?.[1])
  const found = Object.values(PRODUCTS).find(product => product.id === id)
  if (path === '/recommendations') return SUGGESTIONS
  if (!found) return undefined
  switch (path.replace(/\/\d+/, '')) {
    case '/product': return found
    case '/product/images': return [1, 2, 3].map(number => image(number, id))
    case '/product/reviews': return page(found.reviewCount ? REVIEWS : [])
    case '/product/variants': return VARIANTS
    case '/promotion/product': return [makeProductPromotion({ id: 1, endsAt: '2099-12-31T00:00:00Z', ...(id === PRODUCTS.offered.id && OFFERED_WITH_CODE) })]
    case '/shipping/product': return makeProductShipping()
    case '/product/update_view_count': return { viewCount: 1 }
    default: return undefined
  }
}

/** The product page's reads, and for the rest the store's own. */
export function productStoreUpstream(req: IncomingMessage, res: ServerResponse, url: URL): void {
  const path = url.pathname.replace('/api/v1', '')
  if (path === '/builder/published/product') {
    return sendSavedPage(res, 'product', SAVED[wordOf(req) as keyof typeof SAVED] ?? SAVED.never)
  }
  const answer = answerOf(path)
  if (answer === undefined) return browserStoreUpstream(req, res, url)
  sendJson(res, answer)
}
