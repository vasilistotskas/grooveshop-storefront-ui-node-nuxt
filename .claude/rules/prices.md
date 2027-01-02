---
paths:
  - "app/components/Product/**"
  - "app/components/Products/**"
  - "app/components/Offers/**"
  - "app/components/Search/**"
  - "app/components/Cart/**"
  - "app/components/Storefront/Product/**"
  - "app/components/variants/webside/{Product,Products,Offers,Search,Cart}/**"
  - "app/components/variants/webside/AccountArea/Product/**"
  - "app/components/PageSection/{ProductsGrid,ProductsSlider,ProductSuggestions,HeroCarousel,HeroShowcase,HeroShowcaseBold}.vue"
  - "app/composables/{useShopperPrice,useB2BPricing,usePromotionOffer,usePublicPromotions,useAnswerExpiry}.ts"
  - "app/components/Checkout/{Items,Offer}.vue"
  - "app/components/variants/webside/Checkout/Items.vue"
  - "app/components/Chrome/AssistantProductCard.vue"
  - "app/components/variants/webside/Storefront/ProductDetail.vue"
---

# Prices, offers and the price per unit

Read this before you show a price. Greek and EU price law binds what a page says.

## The shopper's price

The price, the struck-through number and the "−N%" beside a product are the ones **this** shopper gets, a
wholesale price included.

- Read them with `useShopperPrice` for one product, or `register` and `pricingOf` of `useB2BPricing` for a
  list.
- Never read `finalPrice`, `effectivePrice` or `priorPrice` off the product, or call
  `productCurrentPrice` or `productAnnouncement`, to show one.
- `test/unit/source-rules/prices-are-the-shoppers.spec.ts` refuses it and names the files that read them
  for something else (analytics, structured data, a cart line's own price).

## An offer on a product's page (`ProductOfferPrice`)

An offer that asks for nothing more is a reduction of the product's price (Directive 98/6/EC art. 6a;
Django's `docs/offered-prices.md` holds every case). So its row in "Offers for this product" shows what one
piece costs with it (`price`), the lowest price of the 30 days before it began (`priorPrice`, through
`ProductPriorPrice`), the percent between them and both per unit. Django works all of it out.

- `app/components/Product/OfferPrice.vue` is one component for every design. A design's `OfferRow` gives it
  the size of the price.
- **A row says what `onProduct(offer)` of `usePromotionOffer` answers**, never `headline`, `conditions` or the
  offer's `name` by themselves. `headline` stays right where an offer is announced in general (`/offers`,
  the checkout).

  | `standing` | The row says |
  |---|---|
  | `PRICE` | The price, and the percent only when Django announces one |
  | `OUTDONE` | That another offer gives as much |
  | `UNAVAILABLE` | Nothing is claimed |
  | `TERMS` (asks for more, or is no price) | The merchant's own name, percentage and amounts |

  `standing` is what the checkout gives a cart of one piece. In the other three rows (`PRICE`, `OUTDONE`,
  `UNAVAILABLE`) the merchant's name, percentage or amount would announce a reduction the law does not allow.
- A row leaves the page at its `validUntil`, and the answer is asked for again. That is the first end among
  the promotions its price rests on, one of which may be in the price with no row. `endsAt` is the offer's
  own end, for the text.
- An answer that says until when it holds (these rows, the delivery date under the buy button) uses
  `useAnswerExpiry` in an open page and the `validUntil` option of `defineCachedRoute` on the server. Never
  a timer or a `no-store` of a route's own.
- A shopper with a wholesale price of the product sees none of these prices: `useProductPromotions` makes
  the row `TERMS`.

## The price per unit (`ProductPricePerUnit`)

Wherever a product's price is offered, what a kilogram, litre or metre of it costs stands beside it, as in
"8,67 €/λίτρο" (Directive 98/6/EC; decision 91354/2017 art. 2Δ and 78; Django's `docs/price-per-unit.md`).

- `app/components/Product/PricePerUnit.vue` is one component for every design. It draws only for a product
  whose store wrote what the pack holds (`pricePerUnit`, optional and nullable). Its words are locked texts.
- It belongs to the price this shopper sees: `perUnit` of `useShopperPrice` and `pricingOf`. A cart line
  shows its own `pricePerUnit`. Django works out the amounts, never the app.
- **It is bold and as large as the price**: the caller gives it the price's own classes. A struck-through
  price has its own beside it (`prior-amount`, `prior-class`): the prior price's, or the retail one above a
  wholesale price. A place that strikes no price passes none.
- It may break after the slash and is never cut. A fixed-height box, such as a bar that follows the
  shopper, makes room for it only while there is one.
- A variant's card shows the one of the pack its price is for, which need not be the lowest per unit.
- The structured data states the price once, in a `UnitPriceSpecification` with `referenceQuantity` and the
  day a sale began, and no `offers.price`, which would make Google ignore the specification. Only for units
  Google knows, not a wash or a dose, and in a unit its two decimals keep right.
- The RSS feed gives it beside its price (`product:pricePerUnit`).
- The checkout's offer shows it too (`checkout.md`). Orders, their emails and the price history show
  none: they offer nothing.
- `test/unit/source-rules/prices-show-their-unit-price.spec.ts` fails a file that prints a price without it.
  `test/browser/pricePerUnit.spec.ts` measures every design from 320 to 1280 px. Add a new place to its
  list.
