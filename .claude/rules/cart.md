---
paths:
  - "app/components/Cart/**"
  - "app/components/variants/webside/Cart/**"
  - "app/components/Storefront/{Cart,CartPage,SavedCart}.vue"
  - "app/components/variants/webside/Storefront/Cart.vue"
  - "app/stores/cart.ts"
  - "app/composables/useCart*.ts"
  - "app/composables/{useFreshCart,useStillHeadedTo,useProductAddToCart,useAddToCart}.ts"
  - "app/utils/cartProblems.ts"
  - "app/plugins/cart-notice.client.ts"
  - "app/middleware/checkout-admission.ts"
---

# The cart

Read this before you change cart lines, the cart page, the drawer or the buy button.

## A line the checkout refuses (`cartLineProblem`)

One rule says what is wrong with a line (`app/utils/cartProblems.ts`), from the two fields Django judges it
by: the store no longer sells the product (`isPurchasable`), or this cart can have none of it, or fewer
than asked (`availableQuantity`).

- `availableQuantity` is also the stepper's maximum (closed at none) and all the buy button goes by once the
  product has a line (`useProductAddToCart`).
- Never judge a line by its product's `active` or `stock`. They leave out a deleted product, what other carts
  hold and what the shopper's own unpaid order gives back.
- `cartStore.problemLines` and `hasProblems` are that rule over the cart and hold every way to the checkout.
  `canCheckOut` adds that there is something in it.
- A checkout opened with another cart returns to the cart page (`middleware/checkout-admission.ts`, the one
  way in). So does an open one, whichever read finds out, until there is an order (`useCheckoutSubmit`; no
  design watches for it itself). What the payment ended with travels in the address, and
  `usePaymentReturnNotice` says it.
- `Cart/LineProblem` says it over the line, page and drawer, and `Cart/Problems` over all lines, by name.
- "None to have" is of now, never "sold out": other carts may hold every unit for minutes.
- A product that is not sold has no Undo once removed.

## Keeping the cart fresh

The store's cart goes stale by itself and is read again without a timer.

- When: the cart page or drawer opens, the tab is shown again (`useFreshCart`; one read serves all), the
  shopper enters the checkout, and Django refuses a quantity, reservation or order for the product.
- A new place that shows the cart calls `useFreshCart` too.
- The first page of a visit keeps the cart its server read until it is live, then reads it
  (`plugins/setup.ts`).
- A read says what it found (`CartRead`). "No cart any more" (emptied in another tab) is an answer the store
  takes. Only a failed read leaves the cart as it was.
- What waits for such a read and then moves the shopper asks `useStillHeadedTo` first, or `useStillOnPage`
  from an open page: they may have chosen another.
- Django refuses a new product for a full cart (400 `cart_line_limit`, with its sentence). Nothing in the
  app counts lines. Whatever adds shows it through `useApiError`.

## What was left out of the cart (`useCartNotice`)

A cart's `mergeWarning` says once that products of another cart did not fit, at a sign-in or by a link.

- Every cart answer goes through `tell` as it arrives, before the store may drop it for a newer one
  (`takeCart` and `readCart` in `stores/cart.ts`). A new way to a cart goes through them.
- The sentence is the storefront's (`cart.left_out`), in the page's language. Only the fact is read off the
  answer.
- The browser says it at once. A server render cannot (the page may redirect, and a toast in its payload is
  lost), so the fact goes in the `cart-notice` cookie, as for a cart link (`openCartLink`). The first live
  page says it and drops the cookie (`plugins/cart-notice.client.ts`).
- The cookie has one value and never a text, because a site under the same domain can write it.
- Never read it off the cart the store keeps. `test/browser/cartNotice.spec.ts` holds it in every design.

## Opening the drawer (`useCartDrawer`)

`show(pressed, addedName)` takes the pressed control and gives it the focus back on close. One that is gone
gives it to the page content (`focusPlace`).

- Name the control from the event (`currentTarget`; a Nuxt UI menu item's `onSelect` gets Reka UI's event,
  whose `detail.originalEvent` is the press), never from `document.activeElement`: Safari gives a pressed
  button no focus.
- `test/browser/buttonActions.spec.ts` presses the way Safari does.
