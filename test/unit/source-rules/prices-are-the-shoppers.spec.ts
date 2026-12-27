import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { APP, appLabel, readSource, withoutComments } from '../../helpers/sourceText'

/**
 * A product's price on screen is the one THIS shopper pays: their
 * wholesale price when they have one, promotions counted. It comes from
 * `useShopperPrice` (one product) or `useB2BPricing`'s `pricingOf` (a
 * list), and so does the reduction announced beside it.
 *
 * Reading the product's own fields, or calling the retail half of the rule,
 * shows a wholesale buyer the retail price: the search window, the hero's
 * product chip, the gallery's discount badge and the variant cards each did
 * (found in the review of #852, 2026-12-25). A file that reads them for
 * another purpose is named here with it.
 */
const NOT_A_SHOPPERS_PRICE: Record<string, string> = {
  'composables/useB2BPricing.ts': 'the rule itself',
  'composables/usePromotionOffer.ts': 'the percent of an offer\'s own price, which `useProductPromotions` leaves out for a wholesale shopper',
  'composables/useProductDetail.ts': 'the view the pixels report, and the retail prices the recently-viewed list stores',
  'composables/useProductSearchData.ts': 'the price range of the whole listing, which filters on the retail price',
  'composables/useReorder.ts': 'analytics',
  'private-preview/samples.ts': 'the made-up cart and order of a private page\'s preview, which nobody shops',
  'stores/cart.ts': 'analytics',
  'utils/checkoutAnalytics.ts': 'analytics',
  'utils/productSchemaOrg.ts': 'structured data: public and cached, the consumer price',
  'components/Product/OfferPrice.vue': 'an offer\'s own prices, which `useProductPromotions` leaves out for a wholesale shopper',
  'components/Product/RecentlyViewed.vue': 'the stored retail price, handed to `pricingOf`',
  'components/variants/webside/Product/RecentlyViewed.vue': 'the stored retail price, handed to `pricingOf`',
  'components/Cart/ItemCard.vue': 'the cart line\'s own price, as the cart charges it',
  'components/variants/webside/Cart/ItemCard.vue': 'the cart line\'s own price, as the cart charges it',
  'components/Checkout/Items.vue': 'the cart line\'s own price per unit, as the cart charges it',
  'components/Checkout/Offer.vue': 'the offer\'s own price per unit, as the quote prices it',
  'components/variants/webside/Checkout/Items.vue': 'the cart line\'s own price, as the cart charges it',
}

/** The retail half of the rule (`shared/utils/productPrice.ts`), called directly. */
const RETAIL_HELPERS = /\b(?:productCurrentPrice|productAnnouncement|shopperPricing|shopperFinalPrice)\b/
/** A price field read off a product. `announcement.priorPrice` is the rule's own answer. */
const PRICE_FIELDS = /\.(?:finalPrice|effectivePrice|discountPercent|announcedDiscountPercent|pricePerUnit)\b|(?<!\bannouncement(?:\([^()]*\))?!?(?:\.value)?\??)\.priorPrice\b|\bproduct(?:\.value)?[?!]?\.price\b/

const readsRetailPrice = (source: string) => {
  const code = withoutComments(source)
  return RETAIL_HELPERS.test(code) || PRICE_FIELDS.test(code)
}

const files = readdirSync(APP, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile() && /\.(?:vue|ts)$/.test(entry.name))
  .map(entry => join(entry.parentPath, entry.name))

describe('the price on screen is the shopper\'s', () => {
  it('reads a product\'s retail price only where it is not shown as the shopper\'s', () => {
    const readers = files.filter(file => readsRetailPrice(readSource(file))).map(appLabel)

    expect(readers.sort()).toEqual(Object.keys(NOT_A_SHOPPERS_PRICE).sort())
  })

  it.each([
    'n(productCurrentPrice(item.product)!, \'currency\')',
    'productAnnouncement(props.product)?.percent',
    'variants.map(v => v.finalPrice)',
    ':current-price="product.finalPrice"',
    'n(product.effectivePrice ?? 0)',
    'product.value?.price',
    'product.priorPrice',
    ':amount="product.pricePerUnit.amount"',
  ])('catches %s', (source) => {
    expect(readsRetailPrice(source)).toBe(true)
  })

  it.each([
    'pricingOf(product.id, product).price',
    'announcement.priorPrice',
    'announcement.value.priorPrice - displayFinalPrice.value',
    'chips[index]!.announcement!.priorPrice',
    'announcement(item.product)!.priorPrice',
    '// `product.finalPrice` is the retail price',
  ])('leaves %s alone', (source) => {
    expect(readsRetailPrice(source)).toBe(false)
  })
})
