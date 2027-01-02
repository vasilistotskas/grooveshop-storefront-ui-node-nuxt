---
paths:
  - "app/components/Checkout/**"
  - "app/components/LegalGuarantee/**"
  - "app/components/Order/**"
  - "app/components/MarketingOptOut.vue"
  - "app/components/Storefront/{Checkout,CheckoutSuccess,ConfirmationPage,GiftCards}.vue"
  - "app/components/variants/webside/Checkout/**"
  - "app/components/variants/webside/Storefront/{Checkout,CheckoutSuccess,GiftCards}.vue"
  - "app/components/Account/{Signup/**,ProviderSignup.vue}"
  - "app/components/variants/webside/Account/{Signup/**,ProviderSignup.vue}"
  - "app/composables/useCheckout*.ts"
  - "app/composables/{useQuotedPayWayOptions,useOrderParcel,useGiftCardPurchase,useMarketingOptOut}.ts"
  - "app/composables/{useSignup,useSignUpByPasskey,useProviderSignup,useSocialProviders}.ts"
  - "app/utils/{checkoutOrder,checkoutForm,deliveryLimits,legalGuarantee}.ts"
  - "server/api/orders/**"
  - "server/utils/marketingOptOut.ts"
---

# Checkout

Read this before you change the checkout, the order, the delivery and payment information, or a form that
makes an account. The cart is in `cart.md`, the address fields in `addresses.md`, and the checkout template
and its sections in `private-pages.md`.

## Pricing is Django's quote

`useCheckoutQuote` is the one pricing path: Django's quote (`POST /api/cart/quote`) of the order the form
would place.

- The summary, the "Pay …" button, the delivery cards (`shippingOptions`), the pay-way fees (`payWays`,
  `useQuotedPayWayOptions`) and the points cap (`freeThresholdValue`) print it as it came. **The app prices
  nothing.**
- The order sends the quote's `expectedTotal` and `cartDigest` (as `expectedCartDigest`), and the quote
  carries the pickup point, so both digests cover the same order. Django creates it only at that total and
  of that cart.
- A 409 `total_changed` or `cart_changed` (told by `code`) refreshes cart and quote and says what changed.
  The next click accepts it.
- The order button waits for a total to accept, and a submit without one does nothing.

## Moving forward (`useCheckoutStepForm`)

**Focus moves with what is shown**, in every design (`useCheckoutPlace`): to the open step of the stepper,
forward or back, and to the heading of the online payment view (`Checkout/OnlinePaymentView`).

- A control that stays while its press is answered (order button, payment retry) is `aria-disabled`, never
  `disabled` or `loading`, which drop the focus.
- The browser then lets a press and Enter through, so the action itself refuses them: `orderHeld` of
  `useCheckoutSubmit` is the one rule of when no order can be sent. The button shows it and `onSubmit` obeys
  it.
- A refused order scrolls to the reason (`bringAlertIntoView`) and leaves focus on the button. A shopper who
  left the checkout meanwhile is not moved.

**Every way forward is one native `submit` of the step's form**, in every design: the page button
(`type="submit"`, `form` set to `CHECKOUT_STEP_FORM_ID`), Enter in a field, the stepper's forward jump and
the retry of the failure and stock alerts (`requestSubmit()`).

- The step's `UForm` validates, and `@submit` and `@error` say what follows. So a rule about leaving a step
  goes there (missing pickup point, stale method: `useCheckoutShippingStep`), never in the click.
- Never call `UForm`'s `submit()`. It fires no `submit` event, and Facebook's and Instagram's in-app browsers
  save what was typed only on that event.
- The button is a plain `type="button"` until the page has hydrated, or an early tap posts the details and
  reloads the page.
- A region the delivery step accepted that a later read no longer holds sends the shopper back with the
  reason. No order goes without one.
- One order, however often the payment form is submitted, is `orderHeld`'s job, not the button's.

**Typed text survives hydration.** The details step keeps what was typed before it hydrated
(`useKeepTypedBeforeHydration`). So does every form the server draws.

- A new form with text fields calls it before its first `await`, and a `UAuthForm` calls
  `useKeepTypedInAuthForm`. Else `test/unit/source-rules/typed-text-survives-hydration.spec.ts` needs a
  reason.
- It keeps named text, pin and number fields only. A control it cannot keep, such as a date field, is
  `readonly` until `onHydrated`.

## An order already paid (`payment_in_progress`)

Django answers an order with 409 `payment_in_progress` and `Retry-After` when an earlier unpaid order of the
same cart was paid, may still be, or could not be closed.

- `server/api/orders/index.post.ts` passes the header on, and `classifyOrderError` gives it its words.
- `useCheckoutSubmit` holds every submit for that time (`retryWait`, from `retryAfterSeconds`: 5 to 120
  seconds). `useWaitCountdown` counts to a moment on the clock, at least a second per tick, so a page that
  slept or a clock set back does not lengthen the wait.
- `Checkout/SubmitError.vue` counts down on its retry button, below the alert, because an alert is read out
  whole whenever it changes. It tells a screen reader when the wait starts and ends. The order button waits
  as long.
- The answer names no order. The link goes to the order this browser placed, only once Django confirms it
  still awaits payment (`readUnpaidOrder`).

## Delivery limits and pay ways (`Checkout/DeliveryAndPayment`)

Before an order, a shopper is told where the store delivers, any limit, and how it takes payment
(Directive 2011/83/EU art. 8(3); Greek law 2251/1994 art. 3δ(3)). It stands beside the cart's checkout
button and above the first step, in every design. A new way into an order carries it too.

- Everything is read (`useShippingPolicy`, `useStorePayWays`), never typed, and its texts are locked.
- `app/utils/deliveryLimits.ts` is the one reading of a policy:

  | Policy | What is said |
  |---|---|
  | A country with no home-delivery row | Pickup points only |
  | Every home row names regions | Home delivery there only, unless they add up to the whole country (`homeReachesEveryRegion`) |
  | A country-wide home row | Everywhere but its `excludedRegionCodes` |
  | A region no carrier reaches | Unreached |
  | A carrier's region row | Replaces its country-wide row there, so a region that carries less is said |
  | Weight | Stated for a kind only when every row of the kind has one |

- The pay ways are those some delivery takes (`payWayKeys`). A country that takes fewer is named with its
  own.
- A policy or pay-way list that cannot be read says it is shown during checkout and holds nothing up.
- The footer, absent on the checkout, lists pay ways through `app/utils/acceptedPayments.ts`.

## Legal guarantee (`LegalGuarantee/Reminder`)

Before an order, the shopper is reminded of the two-year legal guarantee with the EU's harmonised notice
(Directive 2011/83/EU art. 6(1)(l) and 22a; Implementing Regulation (EU) 2025/1960).

- One component for every design: a line under the buy row of the product page and above the order button,
  which opens `LegalGuarantee/Dialog`. Its chunk and file load then. A new order path carries it too.
- It shows nothing on a store with `cart` off. No setting hides it. Its texts are locked.
- The picture is the Commission's own colour SVG, byte for byte (`app/assets/legal-guarantee/`). **Never
  edit, recolour, crop or redraw it** (Annex I). The line's icon is a plain shield, not the notice's artwork.
- The text under the picture is the notice's own, because an A4 page is too small to read on a phone.
  `test/unit/app/utils/legalGuarantee.spec.ts` holds file hashes and words together, so a new file brings
  its words.
- The `GARAN` durability label (art. 6(1)(la)) is not shown: no product field says a producer gives more
  than two years free.

## Refusing marketing email (`MarketingOptOut`)

One unticked box, `app/components/MarketingOptOut.vue`, in every design and with no setting, beside every
field that takes a shopper's address for an order or an account: the checkout's details step (with a saved
address too) and the email, passkey and provider sign-up forms.

- Ticked means **no** to the marketing email a store may send without asking first (Law 3471/2006
  art. 11(3)). It is neither the newsletter box nor the cart reminder's, which ask for consent. Its label
  opens with the refusal, says what still arrives, and its texts are locked.
- The checkout keeps it in its form state (`marketingOptOut`) and sends it with the order. A sign-up sends
  `marketing_opt_out` in the sign-up request (`useSignup`, `useSignUpByPasskey`, `useProviderSignup`).
- The sign-up forms share one choice (`MARKETING_OPT_OUT_STATE`). A sign-out clears it.
- **A provider sign-in leaves the form**, so `keepMarketingOptOutForProvider` keeps the tick in the
  `marketing-opt-out` cookie (30 minutes, strictly necessary, listed with the necessary cookies).
  - This happens on sign-up and login pages (`useSocialProviders().signIn`, which every provider button
    calls). Every form starts from it.
  - The proxies of requests that can create an account send `X-Marketing-Opt-Out: 1`
    (`marketingOptOutHeaders`). A form's own answer wins. A sign-in drops the cookie.
  - One Tap offers no choice, so its callback (`setupSocialLogin`) keeps this visit's choice the same way,
    else sends a refusal kept from this browser.
- A new way to sign in with a provider calls `keepMarketingOptOutForProvider`. Never call
  `useMarketingOptOut` outside a component: its initialiser stays registered, and a sign-out would bring the
  refusal back.
- The refusal is stored nowhere else, and no answer says whether an address refused.
- A new form that makes an order or an account carries the box.

## The checkout's offer (`Checkout/Offer`)

One product the summary offers to add, under its lines, in every design (the sidebars' `offer` slot). It is
the quote's `checkoutOffer`, which Django sends only while `CHECKOUT_OFFER_ENABLED` is on and an automatic
"buy X, get Y" promotion gives a product the cart lacks.

- Both prices are Django's: `offerPrice` is what this cart costs more with it, `price` what one unit costs
  alone.
- For goods sold by weight or volume, each price has its per unit in brackets (`pricePerUnit`: `amount` for
  `offerPrice`, `priorAmount` for `price`), as two `ProductPricePerUnit`s, never one with a `prior-amount`,
  which would strike the second through.
- **It is a tied offer, not a price reduction** (Commission notice 2021/C 526/02). So its line states the
  condition, and never a percentage, struck price, countdown or the promotion's name. Its texts are locked.
- Only the press adds it (Directive 2011/83/EU art. 22).
- A line added late needs no stock hold of its own. The checkout holds stock only inside a submit, for the
  whole cart as Django has it, whatever the pay way, and releases it unless the order was placed. Django finds
  holds by the cart, a line without one takes free stock under lock or the order is refused, and a cart the
  shopper was not shown is a 409 `cart_changed`.
- So an add and a submit never overlap: `addOffer` does nothing while an order is on its way, and
  `onSubmit` nothing while a product is being added.
- The offer is gone once the order exists, and while an attempt's outcome is unknown (no answer, a 5xx):
  Django may hold that order, and a changed cart gets a new idempotency key, so a retry would place a
  second one. Back from the payment page it shows again.
- After the add the row leaves with its button, so the line saying it was added takes the focus, unless the
  shopper moved on. The button is never `disabled` or `loading`, which drop the focus. A refusal is Django's sentence in that place, after cart and quote were asked again.

## Checkout legal texts (`useCheckoutLegalTexts`)

Every order sends `legalDocuments`: each checkout legal text (Django's `CheckoutLegalDocumentEnum`) with its
`contentHashes` version in the order's language. A gift card purchase (`useGiftCardPurchase`) does the same,
under the same notice (`Checkout/TermsNotice`, whose `purchase` prop picks the words), and starts no payment
while a text changed or cannot be shown.

- The versions are read in the browser alone (`server: false`, key `checkout-legal-versions-<slug>`), so the
  server render waits for neither page and the payload carries no legal text.
- They are read from the cached route the linked page renders (`/api/content-pages/<slug>`). Django's
  `page_config` purge keeps it current, about ten seconds after an edit. If the purge fails, the linked page (`/terms-of-use`,
  `/privacy-policy`, cached with `swr`) can show the old text for an hour or more.
- A version read past the cache wins over the first read, which may settle after it.
- A text with no version in that language is read again past the Nitro cache
  (`/api/content-pages/<slug>?fresh=1`, for the legal texts only). Still none refuses the order with
  `legal_document_unavailable`'s words. Never guess a version or send an order without the field.
- A 409 `legal_document_unavailable` marks the named text to be read that way on the next click.
- A 409 `legal_document_changed` reads the named texts fresh and links them above the button
  (`Checkout/LegalTextsChanged`, locked). The next click is the new acceptance and sends the new versions.
- A text read in another version than the shopper saw is linked as changed by the first submit that holds
  every text.
- The versions stay out of the idempotency fingerprint, like the expected total.

## The parcel of an order (`useOrderParcel`, `Order/Parcel`)

One reading and one component for every design, on the order page and the confirmation.

- The number and link come from `trackingDetails` alone, where Django names the parcel that travels: never
  `voucherNo` or `parcelId`, and never a courier's address written here.
- The shipment of ACS or BOX NOW speaks only of its own parcel, which staff may have replaced. Its state,
  scans and label show while the order follows it (the order's number, or no number and not yet left:
  `awaitsDispatch`), its station or locker while that courier has the parcel. A canceled voucher has no
  state, scans or label.
- The label is the order's own carrier's (`shipmentProviderCode`), given to the signed-in owner alone. The
  account's order page asks for it (`withLabel`). The confirmation, which a guest reads, does not.
- A courier is named by `tracking.<code>.name` or as staff wrote it. A provider code (`flat_rate`) is never
  printed.
- A new courier with shipments of its own gets a line in `shipmentsOf` and its `tracking.<code>` texts.
