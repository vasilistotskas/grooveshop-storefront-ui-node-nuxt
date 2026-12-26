type ReductionFields = { priorPrice?: number | null, announcedDiscountPercent?: number | null }
type PerUnitField = { pricePerUnit?: PricePerUnit | null }

/** A price reduction a shopper may be told about (EU Omnibus rule). */
export interface PriceAnnouncement {
  /** The lowest price of the 30 days before the reduction started. */
  priorPrice: number
  /** Whole percent between `priorPrice` and the current price, as Django computed it. */
  percent: number
}

/**
 * What a consumer pays for a product now: `effectivePrice`, which already
 * counts the automatic promotions that need nothing from the basket and so
 * agrees with the cart. `finalPrice` stops at VAT and the markdown.
 * `effectivePrice` is null until the price has been recorded; the product
 * is then sold at its `finalPrice`.
 */
export function productCurrentPrice<F extends number | null | undefined>(
  product: { finalPrice: F, effectivePrice?: number | null },
): number | F {
  return product.effectivePrice ?? product.finalPrice
}

/**
 * The reduction a product may announce, or `undefined`. A struck-through
 * price, a percentage badge or offer wording is an announcement and needs
 * the prior price Django froze when the reduction started: never the list
 * price, the markdown or a recommended retail price.
 */
export function productAnnouncement(product: ReductionFields): PriceAnnouncement | undefined {
  const { priorPrice, announcedDiscountPercent } = product
  return priorPrice != null && announcedDiscountPercent != null
    ? { priorPrice, percent: announcedDiscountPercent }
    : undefined
}

/**
 * The price of one kilogram, litre, metre, wash, dose or piece, which the law
 * asks for beside a price (Directive 98/6/EC; `Product/PricePerUnit`). Django
 * works out each amount; the app only picks the one of the price it shows.
 */
export interface ShopperPricePerUnit {
  amount: number
  /** The same of the number to strike through, where one is struck. */
  priorAmount: number | undefined
  per: ReferenceUnitEnum
}

/** What a shopper is shown a product costs, and what stands beside it. */
export interface ShopperPricing<F extends number | null | undefined = number> {
  price: number | F
  /**
   * The number to strike through, if any: the prior price of an announced
   * reduction, or the retail price above a wholesale (B2B) one, which
   * compares two prices on offer today, outside the consumer rule.
   */
  wasPrice: number | undefined
  /** The reduction a consumer may be told about: none under a wholesale price. */
  announcement: PriceAnnouncement | undefined
  /** `price`, and `wasPrice` where there is one, for one unit: only for a product whose store wrote what the pack holds. */
  perUnit: ShopperPricePerUnit | undefined
}

/**
 * What a shopper pays for a product: their wholesale (B2B) price, when they
 * have one, else the retail price (`productCurrentPrice`).
 *
 * Django caps the wholesale price at `finalPrice`, so only a promotion makes
 * retail the lower of the two. Unless the store lets promotions combine with
 * wholesale prices (`promotionsCombine`), a wholesale cart gets no promotion:
 * the wholesale price is then the one charged, and the one shown.
 */
export function shopperFinalPrice<R extends number | null | undefined>(
  retail: R,
  wholesale: Pick<B2bPrice, 'finalPrice'> | undefined,
  promotionsCombine: boolean,
): R | number {
  if (!wholesale || retail == null) return retail
  const price = Number(wholesale.finalPrice)
  return promotionsCombine ? Math.min(price, retail) : price
}

/** {@link shopperFinalPrice} of a product, with what to say beside it. */
export function shopperPricing<F extends number | null | undefined>(
  product: { finalPrice: F, effectivePrice?: number | null } & ReductionFields & PerUnitField,
  wholesale: Pick<B2bPrice, 'finalPrice' | 'pricePerUnit'> | undefined,
  promotionsCombine: boolean,
): ShopperPricing<F> {
  const retail = productCurrentPrice(product)
  const price = shopperFinalPrice(retail, wholesale, promotionsCombine)
  // Which price applies, not which number: a wholesale price that equals the
  // retail one is still wholesale. Where promotions combine, it is the lower.
  const paysWholesale = wholesale !== undefined && (!promotionsCombine || price !== retail)
  if (!paysWholesale) {
    const announcement = productAnnouncement(product)
    return {
      price,
      wasPrice: announcement?.priorPrice,
      announcement,
      perUnit: perUnitOf(product.pricePerUnit, announcement && product.pricePerUnit?.priorAmount),
    }
  }
  const wasPrice = retail != null && price != null && price < retail ? retail : undefined
  return {
    price,
    wasPrice,
    announcement: undefined,
    // The struck number is the retail price, so the struck price per unit is too.
    perUnit: perUnitOf(wholesale.pricePerUnit, wasPrice !== undefined ? product.pricePerUnit?.amount : undefined),
  }
}

function perUnitOf(
  own: PricePerUnit | null | undefined,
  priorAmount: number | null | undefined,
): ShopperPricePerUnit | undefined {
  return own ? { amount: own.amount, priorAmount: priorAmount ?? undefined, per: own.per } : undefined
}
