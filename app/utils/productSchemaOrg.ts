type SchemaProduct = Pick<
  ProductRetrieve,
  'id' | 'stock' | 'finalPrice' | 'effectivePrice' | 'priorPrice'
  | 'announcedDiscountPercent' | 'reductionStartedAt' | 'reviewCount' | 'reviewAverage'
  | 'brandName' | 'weight' | 'attributes' | 'gtin' | 'mpn' | 'pricePerUnit'
>

/** The product's variant group: the other variants, each on its own page. */
export interface ProductGroupSchema {
  id: number
  name: string
  /** The Schema.org properties the variants differ by. */
  variesBy: string[]
  /** The other variants' page paths. */
  variantPaths: string[]
}

interface ProductSchemaInput {
  product: SchemaProduct
  name: string
  description: string
  /** The canonical product URL. */
  url: string
  imageUrls: string[]
  storeName: string
  currency: string
  /** The category trail by name ("Φόρτιση > Power banks"), when known. */
  category?: string
  variantGroup?: ProductGroupSchema
  /** `null` with the store's reviews off: no rating leaves the page. */
  reviews: ProductReview[] | null
  /** How a reviewer without a name is called, in the page's language. */
  anonymousReviewer: string
  /** A review's comment in the page's language (`extractTranslated`). */
  reviewComment: (review: ProductReview) => string | undefined
}

/** The most reviews a page's structured data lists. */
const SCHEMA_REVIEW_LIMIT = 5

/** The attributes a Product states as properties of its own. */
const PRODUCT_PROPERTIES = new Set(['color', 'size', 'material', 'pattern'])

/** Fewer units than this in stock read as limited availability. */
const LIMITED_STOCK = 5

/** Django's weight units as UN/CEFACT codes, what `unitCode` takes. */
const WEIGHT_UNIT_CODES: Record<string, string> = {
  g: 'GRM',
  kg: 'KGM',
  lb: 'LBR',
  oz: 'ONZ',
  tonne: 'TNE',
}

/**
 * The units of a net quantity that Google's structured data knows: UN/CEFACT
 * codes, and `ct`, its own word for a count (Merchant Center, "Unit pricing
 * measure"). It has none for a wash or a dose, so those are left out.
 */
const QUANTITY_UNIT_CODES: Partial<Record<NetQuantityUnitEnum, string>> = {
  g: 'GRM',
  kg: 'KGM',
  ml: 'MLT',
  l: 'LTR',
  m: 'MTR',
  m2: 'MTK',
  m3: 'MTQ',
  piece: 'ct',
}

/**
 * The smaller unit of the same list, and how many of it make one. Google
 * rounds a quantity to two decimals, and 0.018 m³ is not 0.02: said as 18
 * litres it stays right. It knows no smaller metric unit of area.
 */
const SMALLER_UNITS: Partial<Record<NetQuantityUnitEnum, [unitCode: string, count: number]>> = {
  kg: ['GRM', 1000],
  l: ['MLT', 1000],
  m: ['CMT', 100],
  m3: ['LTR', 1000],
}

/** What the pack holds, in the unit that Google's two decimals keep right; nothing where they would leave zero. */
function quantityOf({ quantity, unit }: PricePerUnit): { value: string, unitCode: string } | undefined {
  const smaller = SMALLER_UNITS[unit]
  if (smaller && Number(quantity.toFixed(2)) !== quantity) {
    const [unitCode, count] = smaller
    // A quantity has three decimals at most: the product is cleaned of what binary fractions add.
    return { value: String(Number((quantity * count).toFixed(1))), unitCode }
  }
  const unitCode = QUANTITY_UNIT_CODES[unit]
  return unitCode && Number(quantity.toFixed(2)) > 0 ? { value: String(quantity), unitCode } : undefined
}

function partition<T>(items: readonly T[], test: (item: T) => boolean): [T[], T[]] {
  return [items.filter(test), items.filter(item => !test(item))]
}

/** The product's weight, when the store has set one. */
function weightOf(weight: SchemaProduct['weight']) {
  const unitCode = weight?.unit ? WEIGHT_UNIT_CODES[weight.unit] : undefined
  if (!weight?.value || !unitCode) return undefined
  return { '@type': 'QuantitativeValue' as const, 'value': weight.value, unitCode }
}

/**
 * A variant's group, as Google's multi-page pattern has it: every variant
 * page repeats the group, and the variants on other pages are their URLs.
 */
function productGroup(group: ProductGroupSchema, brand: string) {
  return {
    '@type': 'ProductGroup' as const,
    'name': group.name,
    'productGroupID': String(group.id),
    'brand': { '@type': 'Brand' as const, 'name': brand },
    'variesBy': group.variesBy.length > 0 ? group.variesBy : undefined,
    'hasVariant': group.variantPaths.map(url => ({ url })),
  }
}

/** The store's answer to a review, as schema.org has a comment on any creative work. */
function storeAnswer(answer: ReviewAnswer) {
  return {
    '@type': 'Comment' as const,
    'text': answer.text,
    'author': { '@type': 'Organization' as const, 'name': answer.storeName },
    'datePublished': answer.createdAt,
    'dateModified': answer.editedAt ?? undefined,
    'inLanguage': answer.language,
  }
}

/**
 * What the pack holds and the unit its price is compared by, as Google has
 * unit pricing: how many of the unit the price is for, never the amount per
 * unit.
 */
function referenceQuantity(perUnit: SchemaProduct['pricePerUnit']) {
  const held = perUnit && quantityOf(perUnit)
  const baseCode = perUnit && QUANTITY_UNIT_CODES[perUnit.per]
  if (!held || !baseCode) return undefined
  return {
    '@type': 'QuantitativeValue' as const,
    ...held,
    'valueReference': { '@type': 'QuantitativeValue' as const, 'value': '1', 'unitCode': baseCode },
  }
}

function availability(stock: number): string {
  if (stock === 0) return 'https://schema.org/OutOfStock'
  if (stock <= LIMITED_STOCK) return 'https://schema.org/LimitedAvailability'
  return 'https://schema.org/InStock'
}

/**
 * The Product node of a product page, for `defineProduct`, built once for
 * every component tree.
 *
 * `sku` is the product id: the feeds' `g:id` (and the pixels' content
 * ids) are the id, and Merchant Center matches the offer a page's markup
 * describes to the feed's by that identifier. A uuid here made Google
 * list a crawled copy of each page beside the feed's product.
 */
export function productSchemaOrg(input: ProductSchemaInput) {
  const { product, reviews } = input
  const announcement = productAnnouncement(product)
  const id = String(product.id)
  // A store that sells its own products names no brand on them.
  const brand = product.brandName || input.storeName
  const [properties, specifications] = partition(
    product.attributes,
    attribute => PRODUCT_PROPERTIES.has(attribute.schemaProperty),
  )

  const price = productCurrentPrice(product).toFixed(2)
  // The sale price holds from when the reduction started: never an
  // invented end date (the schema.org module adds one, which
  // `dropInventedPriceEndDate` takes out), and nothing for a price that
  // is not a sale.
  const validFrom = announcement ? product.reductionStartedAt ?? undefined : undefined
  const holds = referenceQuantity(product.pricePerUnit)
  // With unit pricing the price is stated once, in its specification, and so
  // is the day it holds from: beside an `offers.price` Google ignores the
  // specification, the quantity with it (merchant listing, "Active price").
  const unitPriced = holds && {
    '@type': 'UnitPriceSpecification' as const,
    price,
    'priceCurrency': input.currency,
    validFrom,
    'referenceQuantity': holds,
  }
  // A strikethrough price is an announcement: only the prior price
  // of a reduction that may be announced.
  const struck = announcement && {
    '@type': 'UnitPriceSpecification' as const,
    'priceType': 'https://schema.org/StrikethroughPrice',
    'price': announcement.priorPrice.toFixed(2),
    'priceCurrency': input.currency,
  }
  const priceSpecification = [unitPriced, struck].filter(specification => specification !== undefined)

  return {
    name: input.name,
    description: input.description,
    sku: id,
    productID: id,
    // Only what the store entered: never the sku, which is the feeds' id.
    gtin: product.gtin || undefined,
    mpn: product.mpn || undefined,
    image: input.imageUrls.length > 0 ? input.imageUrls : undefined,
    url: input.url,
    category: input.category || undefined,
    brand: {
      '@type': 'Brand' as const,
      'name': brand,
    },
    ...Object.fromEntries(properties.map(attribute => [attribute.schemaProperty, attribute.value])),
    isVariantOf: input.variantGroup ? productGroup(input.variantGroup, brand) : undefined,
    weight: weightOf(product.weight),
    // The specifications the page shows, so a search engine or a shopping
    // agent reads them as data rather than from the description.
    additionalProperty: specifications.length > 0
      ? specifications.map(attribute => ({
          '@type': 'PropertyValue' as const,
          'name': attribute.attributeName,
          'value': attribute.value,
        }))
      : undefined,
    offers: {
      '@type': 'Offer' as const,
      'price': unitPriced ? undefined : price,
      'priceCurrency': unitPriced ? undefined : input.currency,
      'priceSpecification': priceSpecification.length > 0 ? priceSpecification : undefined,
      'validFrom': unitPriced ? undefined : validFrom,
      'availability': availability(product.stock ?? 0),
      'itemCondition': 'https://schema.org/NewCondition',
      'url': input.url,
      'seller': {
        '@type': 'Organization' as const,
        'name': input.storeName,
      },
    },
    aggregateRating: reviews && product.reviewCount > 0
      ? {
          '@type': 'AggregateRating' as const,
          'ratingValue': product.reviewAverage || 0,
          'reviewCount': product.reviewCount,
          'bestRating': 10,
          'worstRating': 1,
        }
      : undefined,
    review: reviews && reviews.length > 0
      ? reviews.slice(0, SCHEMA_REVIEW_LIMIT).map(review => ({
          '@type': 'Review' as const,
          'author': {
            '@type': 'Person' as const,
            // The name the page shows: first name and initial.
            'name': reviewerName(review.user) ?? input.anonymousReviewer,
          },
          'reviewRating': {
            '@type': 'Rating' as const,
            'ratingValue': review.rate,
            'bestRating': 10,
            'worstRating': 1,
          },
          'datePublished': review.publishedAt || review.createdAt,
          'reviewBody': input.reviewComment(review) || undefined,
          'comment': review.answer ? storeAnswer(review.answer) : undefined,
        }))
      : undefined,
  }
}
