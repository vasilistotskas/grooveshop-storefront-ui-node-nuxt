import { describe, expect, it } from 'vitest'
import { APP, appLabel, parseSfc, readSource, vueFiles, withoutComments } from '../../helpers/sourceText'

/**
 * Wherever a product's price is offered, its price per kilogram, litre and
 * so on stands with it (Directive 98/6/EC; decision 91354/2017 art. 2Δ), so
 * every file that prints one draws `ProductPricePerUnit`.
 *
 * A file prints a product's price when it reads one of its sources (the
 * shopper's price, the variants', a cart line, the checkout's offer, an offer
 * of the product) and
 * formats money.
 */
const SOURCES = /\b(?:useShopperPrice|useB2BPricing|useProductPage|useProductSpotlight|useProductVariants|getCartItems|cartItem|QuoteCheckoutOffer|ProductPromotion)\b/
const MONEY = /'currency'|\bformatPrice\b/
const LINE_PRICE = /\b(?:cartItem|item)(?:\.value)?\??\.(?:finalPrice|totalPrice)\b/

const printsAPrice = (source: string) => {
  const code = withoutComments(source)
  if (!MONEY.test(code) || !SOURCES.test(code)) return false
  // The cart's own figures (a total, a discount) are not a product's price.
  return /\b(?:useShopperPrice|useB2BPricing|useProductSpotlight|useProductVariants|QuoteCheckoutOffer|ProductPromotion)\b|\bdisplayFinalPrice\b/.test(code) || LINE_PRICE.test(code)
}
const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0

const files = vueFiles(APP)
const printing = files.filter(file => printsAPrice(readSource(file)))

describe('a price stands with its price per unit', () => {
  it('in every file that prints a product\'s price', () => {
    const without = printing.filter(file => !/<ProductPricePerUnit\b/.test(parseSfc(file).template!.content)).map(appLabel)

    expect(without).toEqual([])
  })

  it('as often as the shopper\'s price is printed', () => {
    const missing = printing.flatMap((file) => {
      const { content } = parseSfc(file).template!
      const prices = count(content, /\{\{[^}]*\bdisplayFinalPrice\b[^}]*\}\}/g)
      const perUnit = count(content, /<ProductPricePerUnit\b/g)
      return prices > perUnit ? [`${appLabel(file)}: ${prices} prices, ${perUnit} per unit`] : []
    })

    expect(missing).toEqual([])
  })

  it('beside both prices of the checkout\'s offer', () => {
    const { content } = parseSfc(files.find(file => appLabel(file) === 'components/Checkout/Offer.vue')!).template!

    expect(count(content, /\{\{ price\(/g)).toBe(2)
    expect(count(content, /<ProductPricePerUnit\b/g)).toBe(2)
  })

  it('beside a struck-through price too', () => {
    const missing = printing.flatMap((file) => {
      const { content } = parseSfc(file).template!
      return /<ProductPriorPrice\b/.test(content) && !/<ProductPricePerUnit\b[^>]*:prior-amount=/.test(content) ? [appLabel(file)] : []
    })

    expect(missing).toEqual([])
  })

  // The rule still sees the places it is about; a new one that draws it needs no line here.
  it('sees every place there was when it was written', () => {
    expect(printing.map(appLabel)).toEqual(expect.arrayContaining([
      'components/Cart/Drawer.vue',
      'components/Cart/ItemCard.vue',
      'components/Checkout/Items.vue',
      'components/Checkout/Offer.vue',
      'components/Chrome/AssistantProductCard.vue',
      'components/PageSection/HeroCarousel.vue',
      'components/Product/Card.vue',
      'components/Product/OfferPrice.vue',
      'components/Product/RecentlyViewed.vue',
      'components/Product/Spotlight.vue',
      'components/Product/SpotlightBold.vue',
      'components/Product/VariantSelector.vue',
      'components/Search/Modal.vue',
      'components/Storefront/Product/Main.vue',
      'components/variants/webside/AccountArea/Product/Card.vue',
      'components/variants/webside/Cart/ItemCard.vue',
      'components/variants/webside/Checkout/Items.vue',
      'components/variants/webside/Product/Card.vue',
      'components/variants/webside/Product/RecentlyViewed.vue',
      'components/variants/webside/Product/Suggestions.vue',
      'components/variants/webside/Product/VariantSelector.vue',
      'components/variants/webside/Storefront/ProductDetail.vue',
    ]))
  })

  it.each([
    ['a new card', 'const { displayFinalPrice } = useShopperPrice(id, product); n(displayFinalPrice, \'currency\')', true],
    ['a new list', 'const { pricingOf } = useB2BPricing(); formatPrice(pricingOf(1, p).price)', true],
    ['a cart line', 'getCartItems; n(item.finalPrice, \'currency\')', true],
    ['the cart\'s discount', 'getCartItems; n(cart.totalDiscountValue, \'currency\')', false],
    ['a percentage alone', 'const { announcement } = useShopperPrice(id, product)', false],
    ['an order\'s line, which offers nothing', 'n(item.totalPrice, \'currency\')', false],
  ])('judges %s', (_name, source, prints) => {
    expect(printsAPrice(source)).toBe(prints)
  })
})
