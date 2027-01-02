---
paths:
  - "app/private-preview/**"
  - "app/pages/account/**"
  - "app/pages/cart/**"
  - "app/pages/checkout/**"
  - "app/layouts/checkout.vue"
  - "app/layouts/auth.vue"
  - "app/layouts/auth-split.vue"
  - "app/middleware/0.private-preview.global.ts"
  - "app/components/Storefront/{Cart,CartPage,SavedCart,Checkout,CheckoutSuccess,ConfirmationPage}.vue"
  - "app/components/Storefront/{FramedPage,AccountPage,AuthPage,SectionBands,SectionsBelow}.vue"
  - "app/components/variants/*/Storefront/{Cart,Checkout,CheckoutSuccess}.vue"
  - "app/components/Chrome/{AccountShell,CheckoutFrame,AuthFrame}.vue"
  - "app/components/variants/webside/Chrome/{AccountShell,CheckoutFrame,AuthFrame}.vue"
  - "shared/utils/privatePreview.ts"
  - "server/middleware/4.private-preview-address.ts"
---

# Private pages: cart, checkout, account, sign-in and their previews

Read this before you change the sections of the cart, the checkout, the order confirmation, the account or
the sign-in pages, or the private preview of them. Anchors and the other templates are in
`page-templates.md`.

## Preview on sample data

The private pages (`PRIVATE_PAGES`, `shared/utils/privatePreview.ts`) are previewed at
`/_builder/template/<key>`, never at their own address. That address is an `alias` of the real page file,
so the preview is that page, with its shell, layout, middleware and route name.

**Nobody is behind a preview.** Three rules keep it so, each with a test in
`test/browser/privatePreview.spec.ts` that fails without it.

1. **Nitro caches it** (`SWR_ROUTE_PATTERN_RULES`), so the render gets no cookie. Asked for past the cache
   there is only a guarded 404 (`app/private-preview/server.ts`).
2. **The browser sends no cookie and reads nothing of its own** (`guard.ts`, the page's first script), and
   no press, key or form does anything, framed or not. `setup.ts`, `auth.ts` and `websocket.client.ts` do
   not start. The server seats the sample visitor through the stores' own actions (`seatSampleVisitor`).
3. **Every request is answered from a table** (`requests.ts`): a sample (`samples.ts`), or a read of the
   store that says the same to everyone. Anything else throws, is logged as `private-preview:refused`, and
   the editor names it.

- A private page that asks for something new gets its line in the table. A route goes in `STORE_READS`
  only if it never reads who asks. The sign-in configuration is the one exception, safe because rules 1
  and 2 send no cookie.
- The address is a document of its own. A link to it inside the store's app loads it anew
  (`middleware/0.private-preview.global.ts`, which shows no preview of a page a store feature takes away).
  An encoded spelling is redirected to the plain one
  (`server/middleware/4.private-preview-address.ts`).
- Never build the address with `localePath`: it knows the page by name and answers the page's own.

### Adding a private page

1. Add a key to `PRIVATE_PAGES`.
2. Add the `alias` to the page file.
3. Add the lines the request table lacks.

- The editor asks for the drafts' preview itself and sends the frame the answer (the `preview` command),
  because the frame holds no session.
- The template takes only the sections of `PRIVATE_PAGE_SECTIONS` (`privatePage` in
  `staticLayoutRoutes.ts`), below the working part.
- A page that draws from the tab's storage gets there what it reads (`openPrivatePreview`: the
  confirmation's order).
- `oneOfMany` marks a template that draws other pages too (`account-page` is shown as the orders, `sign-in`
  and `sign-up` as their first page). The editor says that those pages have no preview of their own.
- `states` are what the editor can show a page in (`?state=`, `privatePreviewState`). Each is a set of lines
  in `samples.ts`.
- A private page has no share link: its address is a 404, because whoever opened it would see their own.
- A publish of its template purges the preview's cached render (`builderDocumentMatchers`).
- A video in a text stays a link on all of them (`videosAsLinks`).

## The cart (`template:cart`)

The page body is `Storefront/CartPage.vue`, with each design's `Storefront/Cart.vue` inside.

- **A document is never needed.** The server reads it for at most `PRIVATE_SECTIONS_WITHIN_MS`
  (`useBuilderSections`' `within`). A cart nobody saved, one that could not be read and one that is late are
  the design's own, byte for byte.
  - So nothing in `Cart.vue` may leave a mark when it has nothing to draw. A false `v-if` leaves a comment,
    which is why `CartExtras` returns the element it stands around, and the trail follows the page setting
    without a `PageTrail`.
  - It stays so while open: a document arriving later would mount the cart anew under the shopper.
- **Only the cart's own file holds the page.** Its document is asked for beside that file. No other script a
  saved cart needs keeps the lines, the bar or the payment message from being live, or a link from opening
  the page.
- **The anchor has no settings.** Lines, stock warnings, total, checkout button with delivery and payment,
  the unpaid order reminder and the empty state are always drawn. Its open slot `extras` under the lines is
  the product page's.
- On a saved cart (`Storefront/SavedCart.vue`) the browser draws the sections below together, in a place
  the server's HTML keeps for them (`Storefront/SectionsBelow.vue`, `useKeptPlace`), so nothing visible
  moves. The place is released once its end is out of sight. A section not done within
  `PRIVATE_SECTIONS_TOGETHER_MS` stops holding the others, and only one that arrives later may move the
  ones under it.
- The suggestions are a section of a saved cart and part of an unsaved one. The cart draws
  `product_suggestions` its own way (`product_suggestions:cart` in `componentRegistry.ts`), seeded with the
  basket. If cart and answer together take over a second, it is not drawn.
- Like every product strip it counts as shown once seen, not once mounted: Django weighs suggestions by
  it. Seen means half of the list, or half the screen (`useListVisibility`), for Django and GA4 alike.
- `test/browser/cartPage.spec.ts` holds all of it in every design.

## The checkout and confirmation (`template:checkout`, `template:checkout-success`)

Both use `Storefront/FramedPage.vue`: the page is drawn as it is and knows nothing of the sections below.
The cart's rules apply, and these.

- **What the law asks for is the checkout's own**, so no document reaches it: where the store delivers and
  how it is paid on the first step, the lines, total and delivery beside the button, the button's words,
  the terms, the guarantee, the consents and the refusal of marketing. Put a new line of that kind in the
  page (`Storefront/Checkout.vue`, each design's), never in a section, and in `LAW` of
  `test/browser/checkoutOrder.spec.ts`.
- **No section button changes the cart there** (the template's `refusesActions`).
  - A cart that changes while an order's outcome is unknown gets a new idempotency key, so the next try
    places a second order. One that changes while an order is on its way is emptied by its confirmation.
  - This covers `addToCart`, and `addToFavourites` too, which signs a guest in and so merges carts.
  - The server leaves such a button without its target (`pageDocumentOf`, `server/utils/builderPage.ts`:
    published page, preview and share link), and `Builder/ActionField.vue` does not offer it. Never guard
    it in the action's component.
  - The confirmation refuses nothing: the order is placed, and a new cart is a new purchase.
- The new cart starts once the ordered one is let go (`letOrderedCartGo`, once per order, at the checkout,
  else at the confirmation). `cleanCartState` ends every read and change asked of the old cart, so a new one
  goes through `serialized` in the store and passes its `signal`. What is asked meanwhile waits.
- The page's last line is its frame's (`Chrome/CheckoutFrame.vue`), after the sections: the withdrawal
  link, cookie settings and seller identity (`MerchantIdentity`), since the page has no site footer.
- **The browser alone draws the confirmation** (`Storefront/ConfirmationPage.vue`), because the order is in
  the tab's storage. The server keeps the sections' place, and they come after the order is on screen
  (`awaited`), never above it. They are page-wide bands (`bands`, `Storefront/SectionBands.vue`), as on the
  cart. The checkout's stand in its column.
- The address a payment returns to holds the order's key (`isPrivateUrl`). It draws nothing and forwards to
  `/checkout/success`, which holds none, reports the purchase and has the sections.
- `test/browser/checkoutOrder.spec.ts` places an order through every step, for each way a store can save
  the page and each way a section fails, in every design. `checkoutPages.spec.ts` holds the rest.

## The account (`template:account`, `template:account-page`)

`account` is the overview. Every other page in the account frame shares `account-page`. Both are outlets,
and the sections belong to the frame, never to a page: each design's `AccountShell` puts
`Storefront/AccountPage.vue` around its slot, which draws the page and the sections below it in the page's
column (`FramedPage.vue`).

- An account page knows nothing of the sections, and a new one gets them by standing in the frame.
- What the law asks for is the page's own, for example the way out of the contract on an order page
  (`Order/Withdrawal.vue`).
- The document is the store's, the same for every customer, with nothing of a customer in it. The browser
  never waits for it (`hold: false`), and the server only for `PRIVATE_SECTIONS_WITHIN_MS`, so its place is
  in the HTML.
- Moving between pages keeps the drawn sections and none of their reserved room (`useKeptPlace`). The
  overview has its own (`useOnAccountOverview`).
- `test/browser/accountPages.spec.ts` holds all of it in every design.

## Sign-in and sign-up (`template:sign-up`, `template:sign-in`)

Both use `Storefront/AuthPage.vue` on `FramedPage`. `sign-up` covers the pages that make an account
(`isSignUpRoute`), and `sign-in` all the others, confirming it is the shopper included. Their frame is
`layouts/auth-split.vue`, or `layouts/auth.vue` with `Chrome/AuthFrame` in a design of its own. The account
rules apply, and these.

- **The form never moves.** The page fills what the window has left beside the frame's bar and foot
  (`--auth-bar`, `--auth-foot` in `auth-split.vue`) and the sections come after it.
- **An address that holds a key** (`isPrivateUrl`: a password link, a provider's return, a `next` with one)
  is told to nobody: no tracker (`useTrackingAllowed`), no other site, no path in a `Referer` (every page
  uses `strict-origin`, `app.head` in `nuxt.config.ts`; never a `referrerpolicy` that sends more), and no
  section that asks the store for something (`sectionsUnder`).
- A new section of `PRIVATE_PAGE_SECTIONS` that reads the store as it is drawn goes in `ASKING_SECTIONS`.
- `test/browser/signInPages.spec.ts` holds all of it in every design.
