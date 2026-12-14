/**
 * The cart as each analytics vendor's checkout events describe it. The
 * vendors match on their own field names and silently drop anything
 * else, so each shape lives here once instead of once per event.
 *
 * A line's unit price is its product's `finalPrice` (VAT in, discount
 * off), falling back to the net `price`.
 */
type AnalyticsCart = Pick<Cart, 'items'> | null | undefined

type Ga4ProductLike = {
  id?: number | string | null
  translations?: Record<string, { name?: string } | undefined>
  price?: number | null
  finalPrice?: number | null
  effectivePrice?: number | null
  brandName?: string | null
}

const unitPrice = (item: CartItem) =>
  Number(item.product?.finalPrice ?? item.product?.price ?? 0)

const productId = (item: CartItem) => String(item.product?.id ?? '')

/**
 * One GA4 `items[]` entry from a product, cart line, or order line.
 *
 * `item_id` and `item_name` follow Google's spec (`item_name` is the name
 * the page shows in the active locale); optional fields (`item_brand`)
 * are included only when the source actually holds them — never invented.
 */
export function ga4ItemFromProduct(
  product: Ga4ProductLike | null | undefined,
  locale: string,
  options: {
    quantity?: number
    price?: number
    name?: string
  } = {},
): GA4Item {
  const itemId = product?.id != null ? String(product.id) : ''
  const translatedName = product?.translations
    ? resolveTranslated({ translations: product.translations } as TranslationObject<{ name?: string }>, 'name', locale)?.value
    : undefined
  const itemName = options.name || translatedName || undefined
  const itemBrand = product?.brandName || undefined
  const price = options.price !== undefined
    ? options.price
    : Number(product?.effectivePrice ?? product?.finalPrice ?? product?.price ?? 0)
  const quantity = options.quantity ?? 1

  return {
    item_id: itemId,
    ...(itemName ? { item_name: itemName } : {}),
    ...(itemBrand ? { item_brand: itemBrand } : {}),
    price,
    quantity,
  }
}

/** One GA4 `items[]` entry from a cart line. */
export function ga4ItemFromCartLine(
  item: CartItem,
  locale: string,
  quantity?: number,
): GA4Item {
  return ga4ItemFromProduct(item.product, locale, {
    quantity: quantity ?? Number(item.quantity ?? 0),
    price: unitPrice(item),
  })
}

/** One GA4 `items[]` entry from an order line. */
export function ga4ItemFromOrderLine(
  item: OrderItemDetail,
  locale: string,
): GA4Item {
  return ga4ItemFromProduct(item.product, locale, {
    quantity: Number(item.quantity ?? 0),
    price: Number(item.price ?? 0),
    name: item.productName || undefined,
  })
}

/**
 * GA4's `purchase` items: Django's figures (`analyticsPurchase`, the same the
 * server-side purchase sends: net of VAT, discounted unit price, unit
 * `discount`), described by the order line of the same product (category,
 * brand, variant).
 */
export function purchaseGa4Items(
  figures: AnalyticsPurchase,
  lines: readonly OrderItemDetail[],
  locale: string,
): GA4Item[] {
  const described = new Map(lines.map(line => [String(line.product?.id ?? ''), ga4ItemFromOrderLine(line, locale)]))
  return figures.items.map(item => ({
    ...described.get(item.itemId),
    item_id: item.itemId,
    item_name: item.itemName,
    quantity: item.quantity,
    price: item.price,
    ...(item.discount ? { discount: item.discount } : {}),
  }))
}

/** Meta's `content_ids`: the product ids in the cart, lines without one skipped. */
export function cartContentIds(cart: AnalyticsCart): string[] {
  return cart?.items?.map(productId).filter(id => !!id) ?? []
}

/** TikTok's `contents`. */
export function cartTikTokContents(cart: AnalyticsCart) {
  return cart?.items?.map(item => ({
    contentId: productId(item),
    quantity: Number(item.quantity ?? 0),
    price: unitPrice(item),
  })) ?? []
}

/** GA4's `items` for a cart. */
export function cartGa4Items(cart: AnalyticsCart, locale: string): GA4Item[] {
  return cart?.items?.map(item => ga4ItemFromCartLine(item, locale)) ?? []
}

/** OpenAI's `contents`: no price — the event's `amount` carries the value. */
export function cartOpenAIContents(cart: AnalyticsCart) {
  return (cart?.items ?? []).map(item => ({
    id: productId(item),
    contentType: 'product' as const,
    quantity: Number(item.quantity ?? 0),
  }))
}
