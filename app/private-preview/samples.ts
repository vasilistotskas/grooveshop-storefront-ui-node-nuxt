import { PRIVATE_PAGES } from '~~/shared/utils/privatePreview'

/**
 * What a private page shows in the page editor (`PRIVATE_PAGES`): people,
 * products and orders invented for it, that no store has. One place, loaded
 * for that preview alone. Each name says that it is a sample, in the page's
 * language, so a picture of the page is never taken for a customer's.
 *
 * Typed by the generated types and held to Django's own schemas by
 * `test/unit/app/private-preview/samples.spec.ts`. A page in another state (an
 * empty cart, an order that was sent) is a call with other arguments:
 * `sampleCart([])`, `sampleOrder(locale, { status: 'SHIPPED' })`.
 */
export interface PrivateSamples {
  /** The visitor as `useUserSession()` has them; empty for a guest. */
  session: NonNullable<ReturnType<typeof useUserSession>['session']['value']>
  allAuthSession: AllAuthAuthenticatedResponse
  customer: UserDetails
  summary: AccountSummary
  cart: Cart
  quote: CartQuote
  shippingEstimate: GetCartShippingResponse
  shippingOptions: ShippingOption[]
  suggestions: RecommendationResponse
  loyalty: CustomerLoyaltySummary
  orders: Order[]
  /** The order whose confirmation is shown. */
  order: OrderDetail
}

const WHEN = '2026-01-15T10:00:00Z'
const VAT_PERCENT = 24
const DELIVERY = 3
const EMAIL = 'sample@example.com'
const PHONE = '+302100000000'
/** Past every id a store's own records reach, so a sample is never one of them. */
const FIRST_ID = 2_000_000_000

const cents = (value: number) => Math.round(value * 100) / 100
const uuid = (id: number) => `00000000-0000-4000-8000-${id.toString(16).padStart(12, '0')}`

/** The words of the samples, by language: the store's own languages are these two. */
const WORDS = {
  el: {
    firstName: 'Μαρία',
    lastName: 'Δείγμα',
    city: 'Αθήνα',
    street: 'Οδός Δείγματος',
    status: { PENDING: 'Σε αναμονή', PROCESSING: 'Σε επεξεργασία', SHIPPED: 'Απεστάλη', DELIVERED: 'Παραδόθηκε', COMPLETED: 'Ολοκληρώθηκε', CANCELED: 'Ακυρώθηκε', RETURNED: 'Επιστράφηκε', REFUNDED: 'Έγινε επιστροφή χρημάτων' },
    paid: 'Ολοκληρώθηκε',
    delivery: 'Παράδοση στο σπίτι (δείγμα)',
    readingBadge: 'Διαβάζω καθημερινά (δείγμα)',
  },
  en: {
    firstName: 'Maria',
    lastName: 'Sample',
    city: 'Athens',
    street: 'Sample Street',
    status: { PENDING: 'Pending', PROCESSING: 'Processing', SHIPPED: 'Shipped', DELIVERED: 'Delivered', COMPLETED: 'Completed', CANCELED: 'Canceled', RETURNED: 'Returned', REFUNDED: 'Refunded' },
    paid: 'Completed',
    delivery: 'Home delivery (sample)',
    readingBadge: 'Daily reader (sample)',
  },
} as const satisfies Record<string, { status: Record<OrderStatus, string>, [word: string]: unknown }>

type SampleLocale = keyof typeof WORDS
const languageOf = (locale: string): SampleLocale => locale in WORDS ? locale as SampleLocale : 'el'
const wordsOf = (locale: string) => WORDS[languageOf(locale)]

/** The sample products: a name in each language and a price before VAT. They have no picture of their own, so they take the store's placeholder. */
const PRODUCTS = [
  { el: 'Κεραμική κούπα (δείγμα)', en: 'Ceramic mug (sample)', slug: 'sample-mug', net: 10, grams: 350 },
  { el: 'Λινή τσάντα (δείγμα)', en: 'Linen bag (sample)', slug: 'sample-bag', net: 20, grams: 200 },
  { el: 'Ξύλινος δίσκος (δείγμα)', en: 'Wooden tray (sample)', slug: 'sample-tray', net: 15, grams: 600 },
  { el: 'Κερί σόγιας (δείγμα)', en: 'Soy candle (sample)', slug: 'sample-candle', net: 8, grams: 250 },
] as const

export function sampleProduct(index: number): Product {
  const { el, en, slug, net, grams } = PRODUCTS[index]!
  const id = FIRST_ID + index + 1
  const vatValue = cents(net * VAT_PERCENT / 100)
  const texts = { description: '', seoTitle: '', seoDescription: '', seoKeywords: '' }
  return {
    id,
    uuid: uuid(id),
    slug,
    translations: { el: { name: el, ...texts }, en: { name: en, ...texts } },
    embeddedVideos: [],
    category: null,
    variantGroup: null,
    variantGroupTitle: null,
    brand: null,
    brandName: null,
    gtin: '',
    mpn: '',
    price: net,
    vat: 1,
    vatPercent: VAT_PERCENT,
    vatValue,
    finalPrice: cents(net + vatValue),
    effectivePrice: cents(net + vatValue),
    priorPrice: null,
    announcedDiscountPercent: null,
    reductionStartedAt: null,
    offerKind: null,
    potentialPoints: 0,
    viewCount: 0,
    likesCount: 0,
    reviewAverage: 0,
    reviewCount: 0,
    stock: 20,
    lowStockThreshold: 0,
    active: true,
    weight: { unit: 'g', value: grams },
    mainImagePath: '',
    mainImageWidth: null,
    mainImageHeight: null,
    imagePaths: [],
    attributes: [],
    createdAt: WHEN,
    updatedAt: WHEN,
  }
}

/** A sample product, how many of it are in the cart or the order, and how many the cart can have. */
interface SampleLine { product: Product, quantity: number, available: number }
export const sampleLines = (): SampleLine[] => [
  { product: sampleProduct(0), quantity: 2, available: 20 },
  { product: sampleProduct(1), quantity: 1, available: 20 },
]

/** The lines of the sample cart in each state it is shown in. Of what ran out, one has fewer left than the cart asks for, the other none. */
const LINES: Readonly<Record<PrivatePageState, () => SampleLine[]>> = {
  'full': sampleLines,
  'empty': () => [],
  'sold-out': () => sampleLines().map((line, index) => ({ ...line, available: index === 0 ? line.quantity - 1 : 0 })),
}

const totalOf = (lines: readonly SampleLine[]) => cents(lines.reduce((sum, { product, quantity }) => sum + product.finalPrice * quantity, 0))
const gramsOf = ({ product, quantity }: SampleLine) => (product.weight?.value ?? 0) * quantity

export function sampleCart(lines: readonly SampleLine[] = sampleLines()): Cart {
  const total = totalOf(lines)
  return {
    id: FIRST_ID,
    uuid: uuid(FIRST_ID),
    user: null,
    mergeWarning: null,
    items: lines.map((line, index) => {
      const { product, quantity, available } = line
      const id = FIRST_ID + index + 1
      return {
        id,
        uuid: uuid(id),
        cartId: uuid(FIRST_ID),
        product,
        quantity,
        isPurchasable: true,
        availableQuantity: available,
        weightInfo: { unitWeight: product.weight?.value ?? 0, totalWeight: gramsOf(line), weightUnit: 'g' },
        price: product.price,
        finalPrice: product.finalPrice,
        discountValue: 0,
        discountPercent: 0,
        priceSavePercent: 0,
        vatPercent: product.vatPercent,
        vatValue: product.vatValue,
        totalPrice: cents(product.finalPrice * quantity),
        totalDiscountValue: 0,
        createdAt: WHEN,
        updatedAt: WHEN,
      }
    }),
    totalPrice: total,
    totalDiscountValue: 0,
    totalVatValue: cents(lines.reduce((sum, { product, quantity }) => sum + product.vatValue * quantity, 0)),
    totalItems: lines.reduce((sum, { quantity }) => sum + quantity, 0),
    totalItemsUnique: lines.length,
    totalWeightGrams: lines.reduce((sum, line) => sum + gramsOf(line), 0),
    currency: 'EUR',
    promotionDiscount: 0,
    payableTotal: total,
    freeThresholdValue: total,
    appliedPromotions: [],
    promotionFreeShipping: false,
    freeShippingProgress: null,
    appliedCouponCodes: [],
    appliedCoupons: [],
    checkoutReminderRequested: false,
    promotionGiftItems: [],
    promotionNearMiss: [],
    b2bPricing: null,
    createdAt: WHEN,
    updatedAt: WHEN,
    lastActivity: WHEN,
  }
}

/** What the sample cart costs with a delivery, no fee and nothing taken off. */
export function sampleQuote(lines: readonly SampleLine[] = sampleLines()): CartQuote {
  const total = totalOf(lines)
  const grandTotal = cents(total + DELIVERY)
  return {
    lines: [],
    itemsSubtotal: total,
    discountTotal: 0,
    appliedPromotions: [],
    appliedCoupons: [],
    blockingCoupon: null,
    freeThresholdValue: total,
    shipping: { price: DELIVERY, waivedBy: null },
    paymentMethodFee: { amount: 0, waived: false },
    loyaltyDiscount: 0,
    giftCardAmount: 0,
    grandTotal,
    amountDue: grandTotal,
    currency: 'EUR',
    expectedTotal: { amount: Math.round(grandTotal * 100), currency: 'EUR' },
    cartDigest: 'sample',
    checkoutOffer: null,
    shippingOptions: [],
    payWays: [],
  }
}

export function sampleCustomer(locale: string): UserDetails {
  const { firstName, lastName, city } = wordsOf(locale)
  const id = FIRST_ID
  return {
    pk: id,
    id,
    uuid: uuid(id),
    email: EMAIL,
    username: 'sample',
    firstName,
    lastName,
    phone: PHONE,
    city,
    country: 'GR',
    twitter: null,
    linkedin: null,
    facebook: null,
    instagram: null,
    website: null,
    youtube: null,
    github: null,
    languageCode: locale,
    isActive: true,
    isStaff: false,
    isSuperuser: false,
    mainImagePath: '',
    createdAt: WHEN,
    updatedAt: WHEN,
  }
}

/** An order of the sample customer, paid on delivery, in the state `status`; `number` tells two of them apart. */
export function sampleOrder(locale: string, { status = 'PROCESSING', number = 1 }: { status?: OrderStatus, number?: number } = {}): Order {
  const words = wordsOf(locale)
  const id = FIRST_ID + number
  const lines = sampleLines()
  const total = totalOf(lines)
  const isPaid = status === 'DELIVERED' || status === 'COMPLETED'
  return {
    id,
    uuid: uuid(id),
    user: FIRST_ID,
    status,
    statusDisplay: words.status[status],
    statusUpdatedAt: WHEN,
    firstName: words.firstName,
    lastName: words.lastName,
    email: EMAIL,
    phone: PHONE,
    country: 'GR',
    region: null,
    city: words.city,
    street: words.street,
    streetNumber: '1',
    zipcode: '10000',
    floor: '',
    locationType: '',
    fullAddress: `${words.street} 1, 10000 ${words.city}`,
    customerNotes: '',
    items: lines.map(({ product, quantity }, index) => ({
      id: id * 10 + index,
      uuid: uuid(id * 10 + index),
      order: id,
      product,
      productName: product.translations[languageOf(locale)]?.name ?? '',
      sku: `SAMPLE-${index + 1}`,
      price: product.finalPrice,
      quantity,
      isRefunded: false,
      refundedQuantity: 0,
      netQuantity: quantity,
      totalPrice: cents(product.finalPrice * quantity),
      netPrice: cents(product.finalPrice * quantity),
      originalQuantity: null,
      refundedAmount: 0,
      sortOrder: null,
      notes: '',
      createdAt: WHEN,
      updatedAt: WHEN,
    })),
    totalPriceItems: total,
    totalPriceExtra: DELIVERY,
    shippingPrice: DELIVERY,
    paymentMethodFee: 0,
    discountAmount: 0,
    loyaltyDiscount: 0,
    giftCardAmount: 0,
    amountDue: cents(total + DELIVERY),
    payWay: null,
    payWayKey: 'PAY_ON_DELIVERY',
    paymentId: null,
    paymentMethod: '',
    paymentStatus: isPaid ? 'COMPLETED' : 'PENDING',
    paymentStatusDisplay: isPaid ? words.paid : words.status.PENDING,
    isOnlinePayment: false,
    isCollectedOnDelivery: true,
    isPaid,
    canBeCanceled: status === 'PENDING' || status === 'PROCESSING',
    deliveryMethod: { providerCode: null, providerName: null, kind: 'home_delivery' },
    documentType: 'RECEIPT',
    billingVatId: '',
    billingCountry: '',
    billingCompanyName: '',
    billingTaxOffice: '',
    billingActivity: '',
    billingStreet: '',
    billingStreetNumber: '',
    billingCity: '',
    billingZipcode: '',
    attribution: null,
    createdAt: WHEN,
    updatedAt: WHEN,
  }
}

/** The sample order as its confirmation has it on a later visit: a guest's, to be paid on delivery, whose arrival from the checkout is over (`openPrivatePreview`). */
export function sampleOrderDetail(locale: string): OrderDetail {
  const { paymentId: _paymentId, paymentMethod: _paymentMethod, ...order } = sampleOrder(locale, { status: 'PENDING' })
  return {
    ...order,
    user: null,
    orderTimeline: [],
    pricingBreakdown: { itemsSubtotal: order.totalPriceItems, shippingCost: order.shippingPrice, grandTotal: order.amountDue },
    analyticsPurchase: null,
    trackingNumber: '',
    trackingDetails: null,
    hasInvoice: false,
    hasSpecimenReceipt: false,
    boxnowShipment: null,
    acsShipment: null,
    shipment: null,
    shipmentProviderCode: null,
    loyaltyPointsToEarn: 0,
    cancellation: null,
    appliedCouponCodes: [],
    customerFullName: `${order.firstName} ${order.lastName}`,
    isCompleted: false,
    isCanceled: false,
    metaEventIds: {},
    currency: 'EUR',
    isFirstOrder: true,
    paymentHoldExpiresAt: null,
    paymentDecidedBy: null,
    paymentAwaitsReview: false,
    agentCheckout: null,
  }
}

/** The samples a private page draws, in the page's language and in the state it is asked for, for the visitor it is drawn for (`PRIVATE_PAGES`). */
export function privateSamples(key: PrivatePageKey, locale: string, state: PrivatePageState): PrivateSamples {
  const lines = LINES[state]()
  const words = wordsOf(locale)
  const customer = sampleCustomer(locale)
  const orders = [
    sampleOrder(locale, { status: 'PROCESSING', number: 2 }),
    sampleOrder(locale, { status: 'COMPLETED', number: 1 }),
  ]
  const loyalty = {
    pointsBalance: 240,
    totalXp: 240,
    level: 1,
    tier: null,
    pointsToNextTier: 60,
    streak: { days: 3, longest: 5, graceUsed: 0, completed: false, readToday: false, showBadge: false, target: 7, graceDays: 1, points: 50, badge: words.readingBadge },
  }
  return {
    session: PRIVATE_PAGES[key].visitor === 'customer' ? { id: 'sample', user: customer } : {},
    allAuthSession: {
      status: 200,
      data: {
        user: { id: customer.id, display: customer.username ?? '', email: customer.email, has_usable_password: true },
        methods: [],
      },
      meta: { is_authenticated: true },
    },
    customer,
    loyalty,
    suggestions: { surface: lines.length ? 'cart' : 'empty_cart', items: [2, 3].map(index => ({ product: sampleProduct(index), reason: { strategy: 'curated', relationType: null, score: 1 } })) },
    summary: { ordersCount: orders.length, loyalty: { pointsBalance: loyalty.pointsBalance, tier: loyalty.tier }, giftCardBalance: null, businessStatus: null },
    cart: sampleCart(lines),
    quote: sampleQuote(lines),
    shippingEstimate: { estimate: { countryCode: 'GR', price: DELIVERY, currency: 'EUR', free: false } },
    // The one delivery the sample quote is priced with.
    shippingOptions: [{
      providerCode: 'sample',
      providerName: words.delivery,
      kind: 'home_delivery',
      price: DELIVERY,
      currency: 'EUR',
      liveMode: false,
      priority: 1,
      countryCode: 'GR',
      maxWeightGrams: null,
      exceedsMaxWeight: false,
      exceedsParcelSize: false,
      deliveryDaysMin: null,
      deliveryDaysMax: null,
      metadata: {},
      payWays: [],
    }],
    orders,
    order: sampleOrderDetail(locale),
  }
}
