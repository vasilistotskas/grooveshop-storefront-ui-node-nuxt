import type { NetQuantityUnitEnum, PaginatedProductAlertList, PricePerUnit, Product, ProductAlert, ProductCategory, ProductReview, ProductSafety, ReferenceUnitEnum, ReviewAnswer, SafetyContact } from '~~/shared/openapi/types.gen'

/** The timestamp every fixture carries; fixed so snapshots never drift. */
export const FIXTURE_TIMESTAMP = '2026-01-01T00:00:00Z'

/**
 * A valid RFC 9562 v4 UUID derived from a fixture's `scope` and `id`, so
 * two fixtures with different ids never share a uuid and the same id
 * always yields the same one.
 */
export function fixtureUuid(scope: number, id: number): string {
  const tail = id.toString(16).padStart(12, '0')
  return `00000000-0000-4${scope.toString(16).padStart(3, '0')}-8000-${tail}`
}

/** Money is rounded to cents, as Django's `_quantize_cents` does. */
export const cents = (value: number) => Math.round(value * 100) / 100

/**
 * A `makeProduct` override: any `Product` field, plus the merchant's
 * markdown percent that the derived prices are computed from.
 */
export type ProductOverrides = Partial<Product> & { discountPercent?: number }

/** For each unit of a pack, the unit its price is shown for and how many of it make one (Django's `src/product/pricing/per_unit.py`). */
const REFERENCE: Record<NetQuantityUnitEnum, [ReferenceUnitEnum, number]> = {
  g: ['kg', 1000],
  kg: ['kg', 1],
  ml: ['l', 1000],
  l: ['l', 1],
  m: ['m', 1],
  m2: ['m2', 1],
  m3: ['m3', 1],
  wash: ['wash', 1],
  dose: ['dose', 1],
  piece: ['piece', 1],
}

/** The price per unit Django serves beside *price* for a pack of *quantity* *unit*: a bottle of 750 ml unless told. */
export function makePricePerUnit(price: number, { priorPrice = null, quantity = 750, unit = 'ml' }: { priorPrice?: number | null, quantity?: number, unit?: NetQuantityUnitEnum } = {}): PricePerUnit {
  const [per, units] = REFERENCE[unit]
  const ofOne = (amount: number) => cents((amount * units) / quantity)
  return { amount: ofOne(price), priorAmount: priorPrice === null ? null : ofOne(priorPrice), per, quantity, unit }
}

/**
 * A `Product` as Django serialises it, valid against the generated
 * `zProduct` (proved by `test/unit/fixtures/product.spec.ts`).
 *
 * Defaults: id 1, net `price` 50 at 24% VAT with no discount, 10 in
 * stock, 500 g, parler `translations` for `el` and `en`. `uuid` and
 * `slug` follow `id`.
 *
 * The derived money fields — `vatValue`, `finalPrice` — are computed from `price`,
 * the merchant's markdown (`discountPercent`, a fixture knob: the API no
 * longer serialises it) and `vatPercent` the way Django's `Product`
 * properties compute them (`src/product/models/product.py`: discount and
 * VAT are both taken off the NET price, `finalPrice = price + vat -
 * discount`), so `makeProduct({ price: 100, discountPercent: 10 })` is
 * self-consistent. `offerKind` follows the markdown the way the backend
 * labels it. `effectivePrice` is `finalPrice` (no automatic
 * promotion), and the product announces no reduction: `priorPrice` and
 * `announcedDiscountPercent` are null, as Django emits them until a
 * reduction has a frozen prior price. An explicit override of a derived
 * field wins.
 */
export function makeProduct(overrides: ProductOverrides = {}): Product {
  const { discountPercent = 0, ...fields } = overrides
  const id = fields.id ?? 1
  const price = fields.price ?? 50
  const vatPercent = fields.vatPercent ?? 24
  const discountValue = cents((price * discountPercent) / 100)
  const vatValue = cents((price * vatPercent) / 100)

  return {
    embeddedVideos: [],
    id,
    potentialPoints: 0,
    translations: {
      el: {
        name: `Προϊόν ${id}`,
        description: '',
        seoTitle: '',
        seoDescription: '',
        seoKeywords: '',
      },
      en: {
        name: `Product ${id}`,
        description: '',
        seoTitle: '',
        seoDescription: '',
        seoKeywords: '',
      },
    },
    slug: `product-${id}`,
    category: 1,
    variantGroup: null,
    brand: null,
    brandName: null,
    price,
    vat: 1,
    viewCount: 0,
    stock: 10,
    lowStockThreshold: 0,
    active: true,
    weight: { unit: 'g', value: 500 },
    offerKind: discountPercent > 0 ? 'MARKDOWN' : null,
    vatPercent,
    vatValue,
    finalPrice: cents(price + vatValue - discountValue),
    effectivePrice: cents(price + vatValue - discountValue),
    priorPrice: null,
    announcedDiscountPercent: null,
    reductionStartedAt: null,
    mainImagePath: '',
    mainImageWidth: null,
    mainImageHeight: null,
    imagePaths: [],
    reviewAverage: 0,
    reviewCount: 0,
    likesCount: 0,
    createdAt: FIXTURE_TIMESTAMP,
    updatedAt: FIXTURE_TIMESTAMP,
    uuid: fixtureUuid(1, id),
    gtin: '',
    mpn: '',
    attributes: [],
    variantGroupTitle: null,
    ...fields,
  }
}

/**
 * A `ProductCard` as the product list serialises it, valid against the
 * generated `zProductCard` (proved by `test/unit/fixtures/product.spec.ts`).
 *
 * The list row is `makeProduct` cut down to what a card draws: attributes,
 * gallery, variant group, VAT breakdown, net price, view and like counts
 * and the SEO translations are absent. Defaults and derived prices are
 * `makeProduct`'s; `discountPercent` is the same fixture knob.
 */
export function makeProductCard(overrides: Partial<ProductCard> & { discountPercent?: number } = {}): ProductCard {
  const { discountPercent, ...fields } = overrides
  const product = makeProduct({ ...(fields.id === undefined ? {} : { id: fields.id }), discountPercent })
  const { el, en } = product.translations

  return {
    embeddedVideos: [],
    id: product.id,
    potentialPoints: product.potentialPoints,
    translations: {
      el: { name: el?.name, description: el?.description },
      en: { name: en?.name, description: en?.description },
    },
    slug: product.slug,
    category: product.category,
    brandName: product.brandName,
    stock: product.stock ?? 10,
    lowStockThreshold: product.lowStockThreshold,
    active: product.active ?? true,
    finalPrice: product.finalPrice,
    effectivePrice: product.effectivePrice,
    priorPrice: product.priorPrice,
    announcedDiscountPercent: product.announcedDiscountPercent,
    ...(product.pricePerUnit && { pricePerUnit: product.pricePerUnit }),
    mainImagePath: product.mainImagePath,
    mainImageWidth: product.mainImageWidth,
    mainImageHeight: product.mainImageHeight,
    reviewAverage: product.reviewAverage,
    reviewCount: product.reviewCount,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
    uuid: product.uuid,
    ...fields,
  }
}

/**
 * A `ProductCategory` as the category list serialises it, valid against the
 * generated `zProductCategory` (proved by `test/unit/fixtures/product.spec.ts`).
 *
 * Defaults: id 1, a root named «Κατηγορία 1», active, with a photograph and
 * 3 products. `slug` and `uuid` follow `id`.
 */
export function makeProductCategory(overrides: Partial<ProductCategory> = {}): ProductCategory {
  const id = overrides.id ?? 1

  return {
    embeddedVideos: [],
    id,
    translations: { el: { name: `Κατηγορία ${id}` }, en: { name: `Category ${id}` } },
    slug: `category-${id}`,
    active: true,
    parent: null,
    level: 0,
    treeId: id,
    mainImagePath: `media/uploads/category-${id}.jpg`,
    mainImageAlt: '',
    recursiveProductCount: 3,
    createdAt: FIXTURE_TIMESTAMP,
    updatedAt: FIXTURE_TIMESTAMP,
    uuid: fixtureUuid(31, id),
    ...overrides,
  }
}

/**
 * A published `ProductReview` as the product's review list serialises it,
 * valid against the generated `zProductReview` (proved by
 * `test/unit/fixtures/product.spec.ts`).
 *
 * Defaults: id 1, a rate of 8 (four stars), by Μαρία Παπαδοπούλου, on
 * product 1, with a Greek comment. `uuid` follows `id`.
 */
export function makeProductReview(overrides: Partial<ProductReview> = {}): ProductReview {
  const id = overrides.id ?? 1
  return {
    id,
    product: { id: 1, name: 'Προϊόν 1', slug: 'product-1', mainImagePath: '' },
    user: { id: 7, username: null, firstName: 'Μαρία', lastName: 'Παπαδοπούλου', mainImagePath: '', mainImageWidth: null, mainImageHeight: null },
    rate: 8,
    isVerifiedPurchase: false,
    status: 'TRUE',
    isPublished: true,
    createdAt: FIXTURE_TIMESTAMP,
    updatedAt: FIXTURE_TIMESTAMP,
    publishedAt: FIXTURE_TIMESTAMP,
    uuid: fixtureUuid(24, id),
    translations: { el: { comment: `Κριτική ${id}` } },
    ...overrides,
  }
}

/**
 * The store's `ReviewAnswer` as a review carries it, valid against the
 * generated `zReviewAnswer` (proved by `test/unit/fixtures/product.spec.ts`).
 *
 * Defaults: a Greek text by «Κατάστημα», never edited.
 */
export function makeReviewAnswer(overrides: Partial<ReviewAnswer> = {}): ReviewAnswer {
  return {
    text: 'Ευχαριστούμε για την κριτική σας.',
    language: 'el',
    storeName: 'Κατάστημα',
    createdAt: FIXTURE_TIMESTAMP,
    editedAt: null,
    ...overrides,
  }
}

/**
 * A signed-in shopper's active `ProductAlert`, as the alerts list serialises
 * it, valid against the generated `zProductAlert` (proved by
 * `test/unit/fixtures/product.spec.ts`).
 *
 * Defaults: id 5, a restock alert on product 3 for user 7, active and not
 * yet sent. `uuid` follows `id`.
 */
export function makeProductAlert(overrides: Partial<ProductAlert> = {}): ProductAlert {
  const id = overrides.id ?? 5
  return {
    id,
    uuid: fixtureUuid(33, id),
    kind: 'restock',
    product: 3,
    user: 7,
    email: null,
    targetPrice: null,
    isActive: true,
    notifiedAt: null,
    createdAt: FIXTURE_TIMESTAMP,
    updatedAt: FIXTURE_TIMESTAMP,
    ...overrides,
  }
}

/**
 * One page of the alerts list (`GET /api/products/alerts`), valid against the
 * generated `zPaginatedProductAlertList`. `next` is the next page's URL, or
 * none on the last page.
 */
export function makeProductAlertPage(results: ProductAlert[], next: string | null = null): PaginatedProductAlertList {
  return { links: { next, previous: null }, count: results.length, results }
}

/** A manufacturer or responsible person as Django serialises one. */
export function makeSafetyContact(overrides: Partial<SafetyContact> = {}): SafetyContact {
  return {
    name: 'Volt Manufacturing Co.',
    postalAddress: '12 Factory Road\n10001 Shenzhen, China',
    email: 'safety@volt.example',
    website: 'https://volt.example/safety',
    ...overrides,
  }
}

/** A product's safety information: a maker outside the Union, its person in it, and warnings in both languages. */
export function makeProductSafety(overrides: Partial<ProductSafety> = {}): ProductSafety {
  return {
    manufacturer: makeSafetyContact(),
    responsiblePerson: makeSafetyContact({
      name: 'Volt Europe GmbH',
      postalAddress: 'Hafenstraße 5\n20457 Hamburg, Germany',
      email: 'eu@volt.example',
      website: null,
    }),
    translations: {
      el: { safetyInformation: '<p>Μην το βυθίζετε σε νερό.</p>' },
      en: { safetyInformation: '<p>Do not immerse in water.</p>' },
    },
    ...overrides,
  }
}
