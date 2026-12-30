---
paths:
  - "app/components/**"
  - "app/layouts/**"
  - "app/pages/**"
  - "app/middleware/**"
  - "app/providers/**"
  - "app/assets/**"
  - "app/app.config.ts"
  - "app/utils/variantRegistry.ts"
  - "app/utils/apiError.ts"
  - "app/utils/routeGate.ts"
  - "app/utils/route.ts"
  - "app/composables/useApiError*"
  - "app/composables/useCheckout*.ts"
  - "app/composables/useQuotedPayWayOptions.ts"
  - "app/utils/checkoutOrder.ts"
  - "app/composables/useWebPush.ts"
  - "app/utils/webPush.ts"
  - "public/push-sw.js"
---

# Components, layouts and pages

Component categories, styling, images, routing and the SEO/performance constraints.

## Image Handling

Custom `mediaStream` provider (`app/providers/mediaStream.ts`) generates URLs for an external media processing service. URL pattern: `/{src}/{width}/{height}/{fit}/{position}/{background}/{trimThreshold}/{quality}.{format}`. Handles Unicode URL encoding for social media crawlers. Also uses `@nuxt/image` with IPX for local images. `image.format` applies to `<NuxtPicture>` only: a `<NuxtImg>` with no `format` is served in its source format, so pass one where it pays (measure first: flat PNG logos are SMALLER than their WebP/AVIF). Image screens configured: xs(320), sm(640), md(768), lg(1024), xl(1280), xxl/2xl(1536).

The provider's `baseURL` option is static (baked from `NUXT_PUBLIC_MEDIA_STREAM_PATH` at build time) — @nuxt/image has no per-request/per-tenant hook. Per-tenant asset origins (`TenantConfig.assetsDomain`) are instead resolved by `useMediaStreamBaseUrl`/`useMediaStreamImage` (`app/composables/useMediaStreamImage.ts`), which absolutize the relative `src` BEFORE it reaches `$img()`/`NuxtImg`; the provider skips its own `baseURL` whenever `src` already carries a protocol. `ImgWithFallback.vue` does the same absolutization for `media/{schema}/uploads/...` and `static/images/...` paths.

## Layouts

- `default` — Public pages: header/navbar, mobile bottom navigation, footer (lazy-loaded, device-aware)
- `auth` — Login/signup flows, as their page files name it (and as webside renders them)
- `auth-split` — The Volt sign-in frame: the store's ink panel beside the form on desktop, a back button and logo over it on a phone. Page files cannot name it per store, so `design-layout.global.ts` swaps it in for every sign-in, sign-up and re-authentication page (`isAuthPageRoute`) of a tenant `resolveLayout('auth', schema)` puts on Volt

## Middleware

- `auth.global.ts` — Global: redirects unauthenticated users from protected routes
- `identity.global.ts` — Global: hydrates identity/session state
- `design-layout.global.ts` — Global: the layout a tenant's design draws a kind of page in (`resolveLayout` in `variantRegistry.ts`); `setPageLayout` is how a middleware overrides the layout a page file fixed at build time
- `locale-available.global.ts` — Global: 404s a locale prefix the tenant does not serve (`servedLocale`, `Tenant.available_locales`); fails open until the tenant config has resolved
- `saved-language.global.ts` — Global, server only: a signed-in shopper's saved language redirects an address without a language prefix to it (`useUserLanguage().savedLanguageFor`); an address with a prefix stays in its language. A page rendered signed out from the cache switches in the browser after sign-in is restored (`plugins/setup.ts`)
- `guest.ts` — Takes a signed-in shopper from a login/signup page to their account (`auth.md`)
- `<feature>-enabled.ts` (`blog`, `loyalty`, `promotions`, `gift-cards`, `favourites`, `newsletter`, `feedback`, `account-reviews`, `b2b`, `cart`, `catalogue`) — each is one line, `createFeatureGate(<its StoreFeatures name>)` (`app/utils/routeGate.ts`; `b2b-enabled.ts` gates `wholesale`): a hard 404 unless `TenantConfig.features` has that feature. Synchronous, no request, no fallback. The gift-card pages and `/checkout` list a second gate (`catalogue-enabled`, `cart-enabled`): gift cards are bought from the catalogue and an order needs a cart.

## Failed calls: the server's reason

A failed `$api` call tells the shopper why, in the page's language, from Django's error body (`docs/error-contract.md` in the Django repo: `detail` or the field keys, a stable `code`, and for validation `fields: { field: [{ message, code }] }`). Never a sentence the component wrote in advance, never `error.message` / `statusText` (English transport text), and never a comparison against translated text.

- `describeApiError(error, { title?, reason?, fallback?, opensPayment? })` (`app/utils/apiError.ts`) → `{ title, description, code, fieldErrors, requestId, status, serverFault, unanswered? }`. Django's body is `error.data` whichever route was called (`handleError` forwards it); only allauth's flows wrap theirs, at `error.data.data`. Text priority: `errors.codes.<code>` in the locale files, then `reason` (a typed refusal the component can explain better), then Django's message, then `fallback`, then a generic line: "something went wrong on our side" for a 5xx or no answer, "not accepted" otherwise. **A write that ended in 504 is one we stopped waiting for, and Django may have done it**: it is told as "still checking" over any headline or fallback of the caller (`unanswered`; `opensPayment` for a call that only opens a payment page). A question sent as a POST (a quote, a gift-card check, a withdrawal lookup: `READS_BY_POST` in `app/utils/apiError.ts`, where a new one goes) is told that nothing was ordered or changed, under the caller's headline. A page that could not read an order draws `CheckoutStillChecking` unless `wasRefused(error)`: only Django's own refusal says that an order or a payment is not there. Whether a change that failed was made is another question, with one rule for all that keep a key or a hold until it is answered (the order, a withdrawal): `openAfter(error, { before, sent })`. This send is open after no answer, a 5xx, `UNREADABLE_ANSWER` (the 422 of our own server: the order may exist, and `orderMaybePlaced` says so) and `idempotency_in_flight`; after a 401 or a 425 what was open before it is, since Django refused the token before it looked at the key; after any other 4xx nothing is.
- `useApiError().notify(id, error, { title, fallback })` toasts it: the action's headline, the reason, and behind «Λεπτομέρειες» the code and the request id. The id is the ACTION's (`review:create`), so a repeated failure pulses one toast instead of stacking. Raised while the server renders, it says the details in its text and has no button: toasts travel in the page's payload, and a function in there (`useToast().add({ actions: [{ onClick }] })`) answers the whole page with a 500. Never add such a toast in code a server render can reach.
- `useApiFormErrors(form, { fields }).reportFailure(id, error, { title })` for a form: errors on fields the form renders go under their inputs (`UForm.setErrors`), anything else is a toast. `useSavedAddressErrors` adds checkout's hidden-field handling on top of the same `formErrorsOf`.
- A failure that blocks a step (checkout, payment) stays on the page: `useCheckoutSubmit().submitError` shown by `<CheckoutSubmitError>` over `<ApiErrorAlert>`, because a toast times out. A list a form cannot do without is the same: `RegionPicker` takes `retry` (`retryRegions` of `useCountryRegions` and `useCheckoutForm`), set only while the regions could not be read, and says so beside the field with a button that asks again.
- `test/unit/source-rules/errors-go-through-the-helper.spec.ts` fails on a hand-written `toast.add({ …, color: 'error' })` in a `catch`.
- A code the storefront should say in its own words gets an `errors.codes.<code>` entry in `el-GR.json` and `en-US.json`. Codes are Django's identifiers; never branch on a translated message.

## Store features

`TenantConfig.features` is Django's effective state of each optional feature (its plan flag AND its store settings; Django's `docs/store-features.md`). **The storefront reads it and nothing else**: `useStoreFeature('loyalty')` in a component, composable or route middleware, `eventStoreFeature(event, 'blog')` in a Nitro route, `storeFeatureOn(tenant, name)` where there is only a tenant (`shared/utils/storeFeature.ts`). The feature names come from the generated `StoreFeatures` type. Never combine a plan flag with a setting, copy a setting's default, or keep a fail-open or fail-closed fallback for a feature: the answer is already in the tenant payload, so it is known on the server, costs no request and cannot be "unreadable". Gate a feature's request with `enabled: useStoreFeature(...)`, never `immediate` (see "App fetchers" under Conventions in `AGENTS.md`).

`cart` and `catalogue` are features like the rest, and **a store without one makes no request to its API**: Django answers 404 there, and the storefront must not ask (a refusal per page view is a `feature_gate:refused` that pages the team). Catalogue: product rails, hero product chips, the category and brand lists, the quick search, the store-wide suggestions, the saved-products list, the RSS products and the sitemap's product URLs. Cart: the cart store's every action (`stores/cart.ts`, whoever calls it: the setup plugin, a sign-in, a click, the assistant's cart token, a reorder), the cart-claim route, and the checkout page. Gate the request with `enabled: useStoreFeature('catalogue')` (`useApi` / `useLazyApi`), or skip the call in a store or composable; a page that only exists with the feature is gated by its route middleware instead.

Store PREFERENCES are read the same way, from `TenantConfig.preferences`: `useStorePreference(name)` in a component, composable or route middleware, `storePreferenceOn(tenant, name)` where there is only a tenant or in a plugin, which runs before the tenant store is filled (`storePreferenceOn(useTenant().value, name)`; `shared/utils/storePreference.ts`). They are the presentation preferences only (`mobileBottomNav`, `stickyAddToCart`, `recentlyViewed`, `demoAccount`); `cart` and `catalogue` are features, not preferences. Synchronous, no request, no fallback. Both component trees read them this way, the webside tree included; `test/unit/source-rules/store-features-one-rule.spec.ts` fails a feature or preference read from settings or a tenant plan flag anywhere. `shared/utils/gatedRoutes.ts` is the one table the sitemap and the menus read.

(Page/layout transitions are disabled globally in `nuxt.config.ts` via `app.pageTransition: false` / `layoutTransition: false` — no middleware needed.)

## Pages (Routing)

Routes in `app/pages/`: home, products (with category/detail), blog (with category/post), cart, checkout (with success), search, account (extensive sub-routes for auth/2FA/profile/orders/favourites/reviews/subscriptions/loyalty/settings), and static content pages. See `app/pages/` for full structure.

**Every public page file is a thin shell.** It keeps only what Nuxt extracts from
page files at build time — `definePageMeta` (layout, middleware, `validate`) and
`defineRouteRules` (`robots: false`) — and renders
`resolvePage('<key>', tenantStore.schemaName)` from `app/utils/variantRegistry.ts`.
The body (data fetching, 404/503 normalisation, `useSeoMeta`/`useSchemaOrg`, the
template and its `<i18n>` block) lives in `app/components/Storefront/<Body>.vue`;
a tenant that keeps or specifies its own design registers `page:<key>@<schema>`
pointing at `app/components/variants/<schema>/…`. Four-of-a-kind pages share one
body and pass the constant that told them apart as a prop (`Legal.vue` takes
`route`, `BrandPage.vue` and `TemplatePage.vue` take `pageType`; those two are one
body for every design too, drawn in its `page_frame`, which also draws the h1 the
brand page hands it, `heading`, where no section has one). Chrome resolves the same way:
`resolveChrome('navbar' | 'footer' | 'mobile_nav' | 'checkout_header' | 'checkout_frame' | 'account_shell' | 'auth_frame' | 'page_frame', schema)`
in the layouts (`account_shell` is the signed-in account pages' frame: banner +
sidebar; `checkout_frame` is what `layouts/checkout.vue` draws around the checkout,
its last line included; `auth_frame` is what `layouts/default.vue` draws around the sign-in,
sign-up and re-authentication pages of a store that keeps the default layout:
nothing on the platform, whose Volt sign-in frame is the `auth-split` layout,
and webside's `AUTH_PANEL` photo beside the page). The header and the footer are placed by
`Chrome/SectionGroup.vue` alone, in the default layout and on the error page ("The
header and the footer", below). Optional chrome that only
some designs offer (`accessibility_toolbar` for `ekfyseosfyteias`) resolves
through `resolveOptionalChrome` in `Chrome/SkipLink.vue`, which every layout and
`ErrorScreen.vue` open with: the link past the header first, the toolbar's button
next (`test/browser/firstStops.spec.ts`), so every page keeps it without other
designs downloading its chunk or stylesheet. A new layout starts with it. Never put `definePageMeta`/`defineRouteRules` in a body (they are
inert outside `pages/`), and never put visitor-facing markup in a shell.
ESLint enforces both across bodies and pages (`eslint.config.mjs`: page macros are banned under `app/components/**`, and a `useBuilderPage` or `useBuilderSections` anywhere in `app/**` that is awaited neither by itself nor in a `Promise.all`).

**A page's working part is a section: its anchor** (`STATIC_LAYOUT_ROUTES`' `anchor`,
`PAGE_ANCHORS`; contact, feedback, withdrawal, the product list, a category, the search,
the product page, the blog's pages, the offers, the gift cards, the loyalty programme, the
store's texts, the messages and the 404). The first three share one body, `Storefront/TemplatePage.vue`
(`page-type`), in every design: the published page's
sections, the anchor among them, in the design's frame (`resolveChrome('page_frame')`:
the breadcrumb and the design's sections shell). `withPageAnchor` keeps the anchor
exactly once: the first one the store placed, else one at the end (at the start of a
page marked `anchorFirst`, the product, the blog post, a text, a message and the 404:
`anchorOpensPage`, which the catalogue tells Django as `templatesAnchorFirst`), so the page never
built, saved before it had an anchor, unreadable, or holding a version this server does
not know still has its form. Each design draws the anchor as its page always was
(`<anchor>@<schema>`, `componentRegistry.ts`: `Storefront/Contact.vue` and
`variants/webside/Storefront/Contact.vue`); it reads the page's sections and its own
place from `usePageAnchor()` (a hero owns the h1, a band the opening hours), draws
with no settings, hydrates with the page, and is the one section whose failure is the
page's own. Another page's anchor, which only a broken document holds, takes only itself
away: it is drawn in a boundary (`useIsPageAnchor`), and `usePageAnchor()` (the forms),
`useListingPage()`, `useSearchPage()` and `useProductPage()` fail on it. A form asks for
its place before it writes the head, so it leaves the page its title. Its block says `anchorOf` (`app/blocks/contact_form.block.ts`).
In the editor (`app/utils/builderAnchor.ts`) it is a section with a lock: moved like any
other, never hidden, copied or removed, and not in the library. A document saved before
its page had one is opened with it (`withBuilderAnchor`), and a template nobody has saved is in
the switcher (while its store feature is on, the store's design has it and no page of the store's own took its name) and opens as the standard page, or empty where it has no anchor (`builderUnsavedPages`; Django lists only what
is stored, and creates it with the first save, `If-Match: 0`). Nobody has to publish either;
both are saved before a publish, a schedule, a share link or a named version asks Django to
judge the draft (`completed`, `settle`). "Start again" in the page settings is
`builderStandardPage`, the catalogue's `templateDefaults` of that page.
What the page settings hold is `builderPageSettingsHold`'s to say, for the panel and for the
outline's button to it, so a page with no search-engine copy (the product, a category, the
search) still has its button, whose label names what is behind it.
`template-cases.json` holds the cases of both rules, shared with Django.
Every page body is on one list with the templates it draws, or as one that still waits for its
template (`test/unit/source-rules/page-bodies-and-templates.spec.ts`): a new body does not
compile without its line, and the number that waits only goes down.

**The product page is a template** (`product`; its anchor `product_main`). One page body
for every design, `Storefront/ProductDetail.vue`, loads the product, answers the 404, the
503 and the redirect, and writes the head and the structured data. It reads the store's
sections beside the product and never with its id, so one cached answer serves every
product. Its sections load nothing: they take the product from `useProductPage()`.
`product_main` draws the whole buy box (`Storefront/Product/Main.vue`;
`variants/webside/Storefront/ProductDetail.vue`): name, pictures, price with prior price
and VAT, stock, variants, quantity and buy, description, specifications, safety and the
legal guarantee are neither settings nor parts, so no document can lose them. Its one open
slot, `extras`, is under the promises, in a boundary of its own (`PageSection/OpenSlotElements.vue`):
the anchor has none, so a fault in a badge would take the product with it. The slot also waits for
its scripts alone (`PageSection/OpenSlot.vue`'s `Suspense`): in the page's own, one that never came
left the page without a live button, and a link to it without a page. A section under an
anchor is `below-content` (`sectionPlacement`): a hero there does not fetch its picture ahead
of the product's. `product_reviews` and `product_suggestions` are
optional, on this page only, and name no store feature: a store that turns one on later
finds it on the page it saved. A page never saved, or unreadable, is the design's own
(its `Storefront/Product/StandardPage.vue`), drawn
without the section machinery, which only a saved page loads (`Storefront/SavedPage.vue`).
`standardPageTypes` names the same sections in the same order for the editor and the
catalogue (`templateDefaults`); `ProductTemplate.spec.ts` holds the two to the same markup. What the page says of reviews is
what it shows (`reviewsShown`): without their section the structured data has none, and the
stars link nowhere and carry the sentence on how reviews are checked. Each design's anchor
file also carries the page body, the standard page and the other two sections: as files of
their own they cost every product page 24 more requests and 22 kB more script, so a part
added to this page goes in there too.

**The pages that list products are templates** (`products` and `products-category`, whose
anchor is `product_listing`; `search`, whose anchor is `search_results`). Each design keeps
its page files (`Storefront/ProductsIndex.vue`, `ProductsCategory.vue`, `SearchPage.vue`),
which load the data, the head and the sections side by side, and draw through
`Storefront/AnchoredPage.vue`: the trail and the anchor for a page no store saved,
`Storefront/SavedPage.vue` for one a store did. The anchors
(`Storefront/ProductListing.vue`, `Storefront/Search.vue`) ask for no page data of their
own: the texts come from `useListingPage()`, the category from `useListingScope()`, the
search from `useSearchPage()`, and each fails on a page that provides none. The product list
and the search give their h1 to a hero above; a category's is its name, always. The search
page has no search-engine copy (`answersSearch`), and its previews search for a word of the
newest product (`builderPreviewWord`). `ListingTemplates.spec.ts` holds a page saved as it
is to the markup of one never saved, and `test/browser/listingPages.spec.ts` holds the
products, the filters and the way back on every page a store can save.

**The blog's pages are templates** (`blog` and `blog-category`, whose anchor is
`blog_listing`; `blog-categories`, `blog-author`, `blog-post`, whose are
`blog_category_list`, `blog_author` and `article`). Each page keeps its data, texts and
markup in one file per design and draws its anchor itself: the default slot of
`Storefront/AnchoredPage.vue`, which gives it its heading and whether a section is above
or below it, is handed (`providePageDrawing`) to the section that stands for it on a saved
page (`PageDrawing` in `Storefront/SavedPage.vue`), so the block needs no component of its
own in any design. A blog post draws its article among its own markup and the store's
sections above and below it (`useSectionsAroundAnchor`, `PageSection/Stack.vue`), in the
same frame its bands always had; `PageSection/AnchorMark.vue` marks it on the canvas.
`blog-post-middle` stays a template of its own, inside the article's text; until it is saved the switcher lists it while the blog is on, and it opens empty.
`BlogTemplates.spec.ts` and `test/browser/blogPages.spec.ts` hold them.

**The offers, the gift cards, the loyalty programme and the store's texts are templates
in the same way** (`offers`, `gift-cards`, `loyalty-program`; `content-page`, which both
`Storefront/Legal.vue` and `Storefront/Info.vue` draw). What the law or a payment needs
together is one anchor without a setting, so no edit can part or hide it: the amount, the
terms, the right of withdrawal and the button that pays (`gift_card_purchase`); the title,
the text and the date it changed (`content_text`). Never give either a setting that hides
something.

**Two templates have no address a link can name** (`STATIC_LAYOUT_ROUTES`' `preview`,
where the editor shows them; `builderDocumentOutlet`): they are in no sitemap, no cache
and no purge, and have no search-engine copy.
- `message`: the pages a mail or a payment opens (`Storefront/MessagePage.vue`, which each
  of their page files renders with its `message`). The body is a page of its own and knows
  nothing of the sections. It leads its page wherever the document has it (`anchorLeads`,
  in the editor `withLeadingAnchor`), so to confirm or to unsubscribe is never further
  down, and the page takes only the sections `accepts` lists (`layoutAccepts`; the
  catalogue's `templateAccepts`), because its address holds a key: none that loads
  another site, asks for something or sells. A video there stays a link.
- `not-found`: each design's `ErrorScreen.vue`, for a 404 alone. Any other error reads
  nothing of the store. The browser does not wait for the sections (`useBuilderSections`'
  `hold: false`), the server does, within the limit of any read; the status stays 404.
  With sections it brings the app's `UToaster`, which `error.vue` renders outside of, so
  what a section says is shown.

`InfoTemplates.spec.ts` and `test/browser/infoPages.spec.ts` hold them all.

**The private pages are previewed on sample data** (`PRIVATE_PAGES`,
`shared/utils/privatePreview.ts`: the cart, the checkout, the order confirmation, the account, the sign-in), at
`/_builder/template/<key>`, never at their own address. That address is an `alias` of the
real page file, so the preview is that page: shell, layout, middleware and route name. Nobody
is behind it, by three rules, each with tests in `test/browser/privatePreview.spec.ts` that
fail without it:
1. **It is a page Nitro caches** (`SWR_ROUTE_PATTERN_RULES`), so the render gets no cookie.
   Asked for past the cache there is no page, only a guarded 404 (`app/private-preview/server.ts`).
2. **The browser sends no cookie and reads nothing of its own** (`guard.ts`, the page's first
   script), and no press, key or form of it does anything, framed or not. `setup.ts`,
   `auth.ts` and `websocket.client.ts` do not start; the server seats the sample visitor
   through the stores' own actions (`seatSampleVisitor`).
3. **Every request is answered from a table** (`requests.ts`): a sample (`samples.ts`), or a
   read of the store that says the same to everyone. Anything else throws, is logged as
   `private-preview:refused`, and the editor names it. A private page that asks for something
   new gets its line there. A route goes in `STORE_READS` only when it never reads who asks; the
   sign-in's configuration is the one exception, safe because rules 1 and 2 send no cookie.

The address is a document of its own: a link to it inside the store's app loads it anew
(`app/middleware/0.private-preview.global.ts`, which has no preview of a page the store's features take away), and an encoded spelling is redirected to the
plain one (`server/middleware/4.private-preview-address.ts`).

A new private page is a key in `PRIVATE_PAGES`, the `alias` on its page file and the lines the
table lacks. The editor asks for the drafts' preview itself and sends the frame the answer
(`preview` command), since the frame holds no session. Never build the address with
`localePath`: it knows the page by its name and answers the page's own. Its template takes the short
list `PRIVATE_PAGE_SECTIONS` alone (`privatePage` in `staticLayoutRoutes.ts`), below the working part.
A page the browser alone draws from the tab's storage gets there what it reads (`openPrivatePreview`: the
confirmation's order).
`PRIVATE_PAGES`' `oneOfMany` marks a template that draws other pages too (`account-page`, shown as
the orders; `sign-in` and `sign-up`, shown as their first page): the editor says that those have no preview of their own. `states` are what the editor can show a page in (`?state=`,
`privatePreviewState`); each one is a set of lines in `app/private-preview/samples.ts`. A
private page has no share link: whoever opened it would see their own, so its address is a 404. A
publish of its template purges the preview's cached render, the only one there is
(`builderDocumentMatchers`). A video in a text stays a link on all of them (`videosAsLinks`).

**The cart is a template** (`template:cart`; the page's body is `cart-page`, `Storefront/CartPage.vue`, each design's
`Storefront/Cart.vue` inside it). Its rules, for the private pages after it too:

- **A document is never needed.** The server reads it for at most
  `PRIVATE_SECTIONS_WITHIN_MS` (`useBuilderSections`' `within`); a cart nobody saved, one that
  could not be read and one that is late are the design's own, byte for byte. So nothing in
  `Cart.vue` may leave a mark when it has nothing to draw: a `v-if` that is false leaves a
  comment, which is why `CartExtras` hands back the element it stands around, and the trail follows
  the page's setting without a `PageTrail`. It stays so while it is open: a document that comes
  later would mount the cart anew under whoever is using it.
- **Nothing but the cart's own file holds the page.** Its document is asked for beside that file, and
  no script a saved cart needs besides (the slot's elements, the sections' frame) keeps the lines,
  the bar or the payment message from being live, or a link from opening the page.
- **The anchor has no settings.** The lines, the stock warnings, the total, the checkout button
  with the delivery and the payment, the reminder of an unpaid order and the empty state are
  always drawn. `extras`, its open slot under the lines, is the product page's (`PageSection/OpenSlot.vue`).
- **On a saved cart** (`Storefront/SavedCart.vue`) the browser draws the sections below, all
  together, in a place the server's HTML keeps for them (`Storefront/SectionsBelow.vue`, `useKeptPlace`): nothing a visitor
  sees moves when they come. The place is let go once its end is out of their sight. A section
  that is not done in `PRIVATE_SECTIONS_TOGETHER_MS` keeps the others waiting no longer, and
  only one that comes after that may move the ones under it.
- **The suggestions are a section of a saved cart** and part of an unsaved one. The cart draws
  `product_suggestions` its own way (`product_suggestions:cart` in `componentRegistry.ts`), seeded with the
  basket, since the product page's strip lives in that page's file; when the cart and the answer
  take over a second it is not drawn. Like every strip it counts as shown once it is seen, not
  when it is mounted (Django weighs the suggestions by it), and seen is one rule for Django and GA4:
  half of the list, or half the screen (`useListVisibility`).
- `test/browser/cartPage.spec.ts` holds all of it in every design.

**The checkout and the order confirmation are two more** (`template:checkout`, `template:checkout-success`), both on
`Storefront/FramedPage.vue`: the page is drawn as it is and knows nothing of the sections below it. Beyond the cart's rules:

- **What the law asks is the checkout's own**, so no document reaches it: where the store delivers and how it is paid on the
  first step, the lines, the total and the delivery beside the button, the button's words, the terms, the guarantee, the
  consents and the refusal of marketing. A new line of that kind goes in the page (`Storefront/Checkout.vue`, each design's),
  never in a section, and in `LAW` of the test below.
- **No button of a section changes the cart there** (`refusesActions` of the template, `STATIC_LAYOUT_ROUTES`). A cart that
  changes while an order's outcome is unknown gets a new idempotency key, so the next try would place a second order, and one
  that changes while the order is on its way is emptied by its confirmation. That is `addToCart`, and `addToFavourites` too:
  it signs a guest in, which merges the account's cart. The server leaves such a button without its target
  (`pageDocumentOf`, `server/utils/builderPage.ts`: published page, preview and share link) wherever it stands, and the
  editor's `Builder/ActionField.vue` does not offer it. Never guard it in the action's component. The confirmation refuses
  nothing: the order is placed and a new cart is a new purchase, which starts once the ordered cart is let go
  (`letOrderedCartGo`, once per order: at the checkout, else at the confirmation). `cleanCartState` ends every read and change
  asked of the old cart, so a new one goes through `serialized` in the store and gives its call the `signal`; what is
  asked for meanwhile waits.
- **The page's last line is its frame's** (`Chrome/CheckoutFrame.vue`, each design's), after the sections: the withdrawal,
  the cookie settings and the seller's identity (`MerchantIdentity`, each design's), since the page has no site footer.
- **The browser alone draws the confirmation** (`Storefront/ConfirmationPage.vue`): the order is in the tab's storage. The
  server keeps the sections' place, and they come once the order is on the screen (`awaited`), never above it. They are bands
  as wide as the page (`bands`, `Storefront/SectionBands.vue`), as on the cart; the checkout's stand in its column.
- The address a payment comes back to holds the order's key (`isPrivateUrl`) and draws nothing: it forwards to
  `/checkout/success`, which holds none, reports the purchase and has the sections.
- `test/browser/checkoutOrder.spec.ts` places an order through every step for each way a store can have saved the page and
  each way a section fails, in every design; `checkoutPages.spec.ts` holds the rest.

**The account's pages are two templates**: `template:account`, the overview, and `template:account-page`, which every
other page the account's frame holds shares. Both are outlets, and the sections belong to the frame, never to a page:
each design's `AccountShell` puts `Storefront/AccountPage.vue` around its slot, which draws the page as it is and the
sections below it, in the page's own column (`Storefront/FramedPage.vue`). So:

- A page of the account knows nothing of the sections and does nothing for them, and a new one has them by standing in
  the frame. What the law asks to be there (the way out of the contract on an order's page, `Order/Withdrawal.vue`)
  is the page's, so no document reaches it.
- The document is the store's, the same for every customer, and nothing of a customer is in it. The browser never waits
  for it (`hold: false`) and the server only for `PRIVATE_SECTIONS_WITHIN_MS`, so that their place is in its HTML.
- Going from one page to the next keeps the sections that are drawn, and none of the room they were given
  (`useKeptPlace`); the overview has its own (`useOnAccountOverview`).
- `test/browser/accountPages.spec.ts` holds all of it in every design.

**The sign-in and sign-up pages are two more, in the same way** (`Storefront/AuthPage.vue`, on the same `FramedPage`):
`template:sign-up` for the four pages that make an account (`isSignUpRoute`), `template:sign-in` for the other sixteen,
to confirm it is the shopper included. Their frame is `layouts/auth-split.vue`, or `layouts/auth.vue` and `Chrome/AuthFrame`
in a design of its own. Beyond the account's rules:

- **The form never moves.** The page fills by itself what the window has left beside the frame's bar and foot (`--auth-bar`,
  `--auth-foot` in `auth-split.vue`), and the sections come after it, so the form is centred where it was with sections, without, and when they come late.
- **An address that holds a key** (`isPrivateUrl`: a new password's link, a provider's return, a `next` with one) is told to
  nobody: no tracker (`useTrackingAllowed`), no other site, no path in a `Referer` (every page of the store asks with its
  origin alone: `strict-origin`, `app.head` in `nuxt.config.ts`; never a `referrerpolicy` on an element that sends more),
  and no section that asks the store for something (`sectionsUnder`). A new
  section of `PRIVATE_PAGE_SECTIONS` that reads the store as it is drawn goes in `ASKING_SECTIONS`.
- `test/browser/signInPages.spec.ts` holds all of it in every design.

**A template that every page of a record draws** (`STATIC_LAYOUT_ROUTES`' `record`: the
product's, the category's, the blog post's, the blog category's, the author's and the store's texts') has one h1, the record's, as a message and the 404 have their own: the page says so
(`provideRecordHeading`; a page with an anchor through `providePageAnchor`) and a hero there draws its heading as an h2 (`useHeroHeading`).
On any other page the first hero with a heading has the h1 and the ones after it an h2 (`headingSection`; the sections shells hand their sections over with `provideHeadingSections`).
It has no address: the editor and a share link draw it on the store's newest
record (`useBuilderPreviewRecord(kind)`), a link to another record keeps the template
open on that one, and its page settings leave out the search-engine copy, which is the
record's.

**A page without a record has one h1 and a description of its own.** Its description is, in
this order: what the store wrote (`seoDescription` in the page's settings; the content page's
own on the four legal routes), the page's own words (`useSeoMeta` in the body, the anchor or
the section), then the running text of its sections (`sectionsText`, which `useBuilderPage`
registers at `low`). The store's general description is for the home page: any other page that
sends it repeats it. A custom page whose sections draw no h1 has a hidden one: its title, its
first heading or the store's name. A section type that draws an h1 belongs in
`HEADING_SECTION_TYPES` (`shared/pageSections.ts`). `test/browser/pageDescriptions.spec.ts`
reads both from the production build's HTML in every design.

**The header and the footer are section groups with a working part** (`group:header`,
`group:footer`; `shared/utils/sectionGroups.ts`). `Chrome/SectionGroup.vue` draws the
store's own sections above and below it (`groupAccepts`: `free_section`) and the part
itself, `header_menu` or `footer_menu`, once, in the store's design
(`resolveChrome('navbar' | 'footer')`), whatever the store saved: no document, an empty
or unreadable one, or one of a newer build gives the design's standard one. Its links
are one table for the pages and the editor (`shared/utils/standardHeader.ts`,
`standardFooter.ts`; `useStandardHeader`, `useStandardFooter`; `builderStandardGroups.ts`).
- **What is always there is no setting.** In the header, the ways through the store: the
  logo, the menu, the search, the cart and the account, each where the store has the
  feature; in webside's also the language and the colour mode and in ekfyseosfyteias's
  both and the call, which have no other place in that design. In the footer, what the
  law wants on every page: the seller's identity (N. 4919/2022 art. 22) with a phone and
  an email (Directive 2000/31/EC art. 5(1)(c)), the withdrawal link (Directive 2011/83/EU
  art. 11a), the terms, the privacy and the cookie policy, which a menu that leaves them
  out gets back (`unlinkedFooterPages`; a link whose label shows no word in the page's
  language is no link, in every menu and in the list of content pages:
  `hasVisibleWord`), the cookie settings (GDPR art. 7(3)), and
  ekfyseosfyteias's EU funding banner. The strip above the header is the layout's own, in
  no document, and first after the skip link.
  `test/nuxt/components/Chrome/SectionGroup.spec.ts` holds them in every design with
  everything else left out: a new design's header and footer are added there.
- What a store may leave out is a `hide…` setting of the part, absent while it shows;
  `scrollsAway` lets a header that follows the page go up with it (`data-scrolls-away`,
  which `main.css` reads to reserve no room). Each design takes them as props and the
  block's `editor.designSettings` lists those it draws (`block-design-settings.spec.ts`).
  The language and the colour mode the header leaves out are in the default footer
  whatever its own settings say: a desktop has no other place for them.
- The notice bar stays the store's `ANNOUNCEMENT_BAR` setting, inside each design's header.
- The phone's menu is `group:mobile`, without a working part: empty, a phone lists the
  header's links beside what each design's panel always holds, but in webside, whose
  phone menu has links of its own (`phoneMenuFollowsHeader`).
- The footer column that `showsMerchantIdentity` has the legal details under its links, in
  every design; in the default one only of its first two columns.
- The sections travel with the menus (`headerAbove`, `footerBelow`, … of
  `/api/builder/navigation`), and only a store that has some gets the keys, the reads
  and the script. A read only they need that fails leaves them out, never the menus.
  Each group's are a page of their own to what they hold (`providePageSections`): a button
  over the header opens a window under it, never one of the page or of the footer.
- They are off every address that holds a secret (`isPrivateUrl`), off a page that
  says so itself (`groupSections: false` in its meta, for a message whose address
  holds none), and off every error page but the 404 (`SectionGroup`'s `alone`). The
  checkout and the sign-in have headers of their own and neither region.
- In the editor a store finds each group as it stands though it never saved it
  (`builderUnsavedGroups`), in the words its pages have, the store's own texts in every
  language included (`standardGroupWords`), and Django creates it with the first change.
  A section added there changes nothing else a visitor sees (`Chrome/FirstSave.spec.ts`).
- A section over the header is the first thing on the page: its pictures are asked for at
  once (`above-header`, `usePictureLoading`), without the LCP hints of the page's hero.
`test/browser/header.spec.ts` and `footer.spec.ts` hold the regions in every design.

**The trail over a page has one place, `PageTrail`** (`Page/Trail.vue`, with the room it
takes as its class). A page's body draws its breadcrumb inside one, in every design;
`useBuilderSections` says where the store has it (`usePageTrail`): at the top of a page
that says nothing of it, nowhere with the page setting `hideTrail` (a hidden section never
reaches the storefront, so the choice is the page's), or in the section that shows the
`page_trail` element, which draws the same breadcrumb. A page the store made has a trail
only there: home, then the page (`useCustomPage`). The server says which one that is
(`shared/builder/trail.ts: withPlacedTrail`, one for each page): never one in a window, a
tab, a slide or anything else that keeps it from someone, nor in a document that has no
trail of its own (the band inside an article, a header). It draws nothing there and the
trail stays at the top; the editor's preview says so. A body whose breadcrumb is inside
its anchor's own drawing (webside's search, the default loyalty programme,
ekfyseosfyteias's blog) also says what draws it as it is set up (`trail.crumbs`): a section
above the anchor is drawn first on the server. The structured data is the page's own and
stays whatever the store chose. `pageHasTrail` names the pages without one, for the
editor's switch, and `test/browser/pageTrail.spec.ts` holds it and every page of every
design to it: a new page is held there by its route alone.

**An entity page's `[slug]` is decorative, and a stale one is redirected.** The
id names the record, so `/products/2/any-slug` would render. A page that
declares its document with `useDocumentLocales().declare(locales, path)` (every
product, product category, blog post and blog category page, in every design)
answers a 301 to `path` when the URL asked for is not it: same language prefix,
query and hash kept, from the entity the page already fetched
(`navigateTo(..., { redirectCode: 301, replace: true })`: the response on the
server, a `replace` on a client navigation). A new id+slug page declares its own
path and gets the redirect; never write one by hand. A share link
(`useBuilderSurface()` is `share`) never redirects: it draws the entity at its
own address, `/_builder/preview/<token>/<slug>` (the link's `?page=<slug>` moves into the
path as it opens, so that the page's own `?page=2` and filters never replace it), and a 301 would leave for the live
page and stay in the browser's cache.
A share link is a document of its own (`app/middleware/0.share-preview.global.ts`): whatever
leads out of it, to the store or to another page of the link, loads anew, so the draft's
menus and texts stay behind and Django is asked for the link each time, also when the browser
gives the page back as it was left. A link from the store into one loads anew too. The next page
is told the store's origin as its referrer and never the link's address, which holds its token
(`strict-origin`, as every page). In a frame, where an AI app shows a draft, a link to the
store does nothing, before the app is awake too (`keepShareFrame`): the store's pages refuse to be framed.

**`localePath` takes a route name or a location, never a path string.** With
typed pages, `@nuxtjs/i18n` types its argument as a name from `RouteMapI18n`
or a location object; a path string still works at runtime only for backwards
compatibility. A fixed destination is a name (`localePath('products')`,
`localePath('account-login')`); a URL builder's result is `{ path: productUrl(…) }`;
a path known only at runtime (CMS/menu links, notification targets, breadcrumb
`to`) goes through `pathLocation()` (`app/utils/route.ts`), which keeps its
`?query` and `#hash`. A bare `{ path }` would drop them, because vue-router
keeps only the pathname of `path`. A link a store wrote (a page-builder link
setting, a banner's link), which may be someone else's `https://` page, goes
through `useLinkTo()` (`app/composables/useLinkTo.ts`): the URL as it is,
which `NuxtLink` renders as an external link, or the path through
`pathLocation()`. `localePath(pathLocation(url))` turns an external URL into a
route of the store.

## A page of a list is its own request

A `useApi` whose query names a `page` or an `offset` takes no `key`: Nuxt's own is made of the address and the query, so an answer belongs to the page it was asked for. Under one key for every page, page 1's request waited for page 2's answer and showed it, and with `dedupe: 'defer'` it was never sent when page 2 was the list's first request (#857). A key of ours also hides the page's own payload, which a cached page's navigation has read already, and the list is then asked for twice. `test/unit/source-rules/paged-lists-have-no-key.spec.ts` refuses one. While a page of products loads, `useProductListing` gives none (the grid shows skeletons, the page links stay); the counts of the filter column stay the last answer's.

## The `webside` design

Webside (tenant #1) is the first store with its own **design**: its own templates
(markup, layout, styling) under `app/components/variants/webside/**`. Other stores
may get a design of their own later. A design is a store's presentation layer and
nothing more: **every platform feature, fix, piece of logic and admin tool must
reach every design**, and a feature that works in the default templates but not in
webside's is not done. What a design owns is its LOOK, and that look must not change
by accident (a lint auto-fix, a shared refactor); changing it on purpose is normal
work.

The tree is registered in `nuxt.config.ts` with the auto-import prefix `Webside`, so a
webside component that renders `<ProductCard>` would silently pick up the default
card instead; inside that tree every reference to another webside component carries
the prefix
(`<WebsideProductCard>`, `<LazyWebsideSearchInput>`,
`resolveComponent('WebsideBlogPostCardMobile')`). References to SHARED components
(`Anchor`, `ImgWithFallback`, `TenantLogo`, `DynamicForm`, `Cookie*`, `Chat*`,
`MobileOrTabletOnly`, `DesktopOnly`, `FormPhoneInput`, `FormStreetInput`, `FormCountryFlag`, `UserAvatar`,
`CheckoutHostedPayment`, the locker/map pickers, `U*`) stay unprefixed.

The account area, the re-auth pages and the newsletter confirmation joined it
later than the rest. Where a default had drifted from its first webside copy by
then, the version those pages rendered is kept apart under
`variants/webside/AccountArea/` (`WebsideAccountAreaProductCard`,
`WebsideAccountAreaPageWrapper`, …) — those copies are for those pages only.

**Reviews are the exception (owner decision 2026-10-17, storefront #165).**
Webside's product page, its product cards (`Product/Card`, `Product/Suggestions`,
`AccountArea/Product/Card`, `Storefront/Account/OrderDetail`) and its "My reviews"
page mount the shared review components, styled in webside's own tokens (zinc
primary, `--ui-secondary`, the system face, the tenant theme's radius), so a
reviews fix lands once for every store. `page:account-reviews@webside` is only
webside's page frame (`AccountArea/Page/Reviews.vue`) around the platform body.
A shared review component styles itself with tokens and Nuxt UI classes, never a
`--volt-*` variable, and a webside-specific touch is a prop or a slot, never a
copy. `test/unit/source-rules/reviews-are-one-implementation.spec.ts` fails the
day a webside file draws its own stars or a review component returns.

**Where reviews come from** is stated under the heading of the reviews once there is one, and beside the stars of a product page that shows no reviews (`Product/Reviews/Origin`; Directive 2005/29/EC art. 7(6)): the store checks every review before it is published, one badged «Επαληθευμένη αγορά» is from a customer who bought and received the product, and for the others that is not confirmed. The sentence and the badge are locked (`shared/constants/lockedTexts.ts`); it holds because Django publishes a review only once staff approve it. A surface that shows a product's reviews without this section needs the statement too.

**The store's answer to a review** (`Product/Reviews/Answer`; Django's `docs/review-answers.md`) shows under the review on the product page and on the customer's own reviews, plain text with its line breaks, signed with the store's name; its absence (`null`, or no field) draws nothing. The structured data has it as the review's `comment`; Google documents no use of it. The review sheet's box (`notifyOnAnswer`) is the consent the notice email rests on: never ticked beforehand, its text locked, and it shows what the review has until the shopper changes it. The sheet asks for the review anew each time it opens and an edit sends only what the shopper changed: words sent again under another language, or a choice nobody made, would take the review off the page or undo a later stop of the emails. An answer never says anything about whether the review is verified.

Rules:

- **A design owns its look, not its behaviour** (owner decision 2026-10-23,
  restated 2026-10-28). Never restyle, translate or re-lay-out a file in that
  tree by accident; its output is pinned by
  `test/nuxt/variants/webside/design-render.spec.ts`, whose snapshots change only
  when its design is meant to change. Its business logic follows the platform: a
  fix to what a component does, which data it reads or which gate it applies
  lands in both trees (one `trees()` spec body covers both), and a render that
  was not meant to change must stay byte-identical (`scripts/capture-ssr.mjs` +
  `scripts/diff-ssr.mjs` against the staging baselines).
- **The webside design makes no request of its own.** Every fetch a webside
  copy needs lives in the composable both trees use (the 2026-10 logic
  consolidation moved them all), so the default's fix reaches webside too;
  `test/unit/source-rules/webside-fetches-nothing.spec.ts` fails on any
  `$api` / `useApi` / `useLazyApi` / `useRequestApi` / `useAsyncData` under
  `variants/webside/`.
- `test/unit/source-rules/webside-isolation.spec.ts` fails on an unprefixed
  reference; `test/unit/app/utils/variantRegistry.spec.ts` fails when a page or
  chrome key loses its `@webside` entry, which would hand webside the redesign.
- A tenant that wants its own design registers `page:<key>@<schema>` /
  `chrome:<slot>@<schema>` the same way.
- **A shared section draws the store's own controls and cards through a PART**, never
  through a webside copy of the section. `resolvePart(key, schema)`
  (`variantRegistry.ts`) answers a design's component for a control inside a
  shared component (`product_add_to_cart`, `product_restock_alert`) and how
  its props are spelt from what the shared component knows (`DesignPartInput`),
  since the designs' components declare different props; a design with no
  `part:<key>@<schema>` entry gets the platform's. Webside's sections are the
  shared ones, its product card, product grid, post cards, category slider,
  recently viewed rail and carousel of pictures alone each a part
  (`product_card`, `product_grid`, `blog_post_list`, `blog_category_slider`,
  `recently_viewed`, `picture_carousel`; `useDesignPart` reads one), so a setting
  added to a section works there at once. `Product/Spotlight` (the
  `hero_showcase` product card) is the first user: one component in every
  design, each store's own buy button and restock alert inside it.

## Component Categories

Components in `app/components/` organized by domain:
- **Account** — Login/Signup forms, 2FA flows (TOTP, WebAuthn, recovery codes), email/password/sessions/providers management, settings, auth navigation; the account pages' PageHeader and the favourites tabs. The signed-in frame is `Chrome/AccountShell.vue` (band + sidebar, mounted by `default.vue` on account routes), its navigation `useAccountNavigation` (the webside tree keeps `useAccountMenus`), its figures one BFF request (`server/api/user/account/summary.get.ts`)
- **Blog** — Post lists/carousels, comments (with likes, and `ReadingBadge` beside the name of a reader who shows theirs, one component for every design's card), categories, tags, content renderer; `Level` (how hard a post is, in words, on the post and its cards) and, for a post of a series with more than one part to read, `SeriesPlace` (above the text) and `SeriesNext` (the card after it): one component each for every design, fed by `useBlogPostPage`'s `blogPostSeries`; `Quiz` (the questions at the end of a post, `useBlogQuiz`: the answers stay in memory and no request carries them, so it has no `<form>`, and the page of such a post is not recorded: `useRecordingHold` stops Microsoft Clarity from its first render until the reader leaves it; `POST /api/blog/posts/<id>/quiz/complete` says only that it is finished, for a signed-in customer of a store that gives points, and points are shown from Django's answer alone)
- **Cart** — Cart button (with item count), item cards
- **Checkout** — Items list; `HostedPayment` (one component for every provider that takes the payment on its own page, and every design: a new one is a name in it)
- **Cookie** — The consent preferences (`Preferences.vue`: a bottom sheet on a phone, a modal from `sm`); the banner itself is `Chrome/CookieConsent.vue`, one for every design
- **Form** — the shared fields: `PhoneInput`, `StreetInput`, and `Picker` (`FormPicker`), a `USelectMenu` for one value of a short list. A `USelectMenu` is a button, so its label is its whole name: use `FormPicker`, whose name holds the field and the value (WCAG 2.5.3)
- **DynamicForm** — Multi-step form system
- **Loyalty** — PointsBadge, RewardsCard (the account overview's), Summary, TierSystem, ProgressHero, Transactions, Redemption; `ReadingStreak` (the daily reading reward on the loyalty page, one component for every design: it draws from the loyalty summary, nothing while its `streak` is null, and asks before the badge shows beside the shopper's comments. The read is reported by `useReadingStreak`, once a day: `useArticleRead` says through `onRead` that a post was read, and `useBlogPostPage` passes that to it and to the Meta Pixel)
- **Order** — Progress (the five-step strip), StatusBadge, Thumbs, Parcel ("The parcel of an order", below) — the account's order rows and order page (`app/utils/orderStatus.ts` holds the flow and the status tints)
- **Product** — the product page's parts (Images/ImageModal gallery and zoom, VariantSelector, Offers, NotifyMe alerts dialog, Review sheet, Suggestions grid), Favourites, CardSkeleton, `Safety` (the manufacturer, the responsible person in the Union and the warnings, EU 2023/988 art. 19: one component for every design, mounted below the description and always open, never in a tab or accordion, only when `productSafety` is set; its warnings are rich text, so it takes the product's `embeddedVideos`, and its labels are locked texts). **Reviews is one implementation for every store, webside included** (below): `Reviews/Section` (id `reviews`: summary, write button, list, the sheet), `Reviews/Overview`, `Reviews/List` (sort, show all, load more), `Reviews/Item`, `Reviews/Answer` (the store's answer), `Reviews/Text` (a text with its "Read more"), `Reviews/Stars`, `Reviews/StatusBadge`, `Product/Rating` (the "4.3 · 12" quote on cards and beside the title) and `Review.vue` (the write/edit sheet: `UDrawer` below `sm`, `UModal` from it up, chosen by `useDevice`)
- **Products** — the listing (Header, CategoryChips, Browse, List, Toolbar, Sidebar, Pagination, Filters: CategoryTree, AttributeValues, PriceRange, ActiveFilters) and the Rail of product cards
- **Search** — Input, Modal, GuideCard
- **User** — Avatar, NotificationsBell
- **Page** — Breadcrumb, SectionsShell, Title, Wrapper
- **UI/Layout** — Steps (every flow's steps: `UStepper` with the open one said in the page's language, where Reka UI says it in English; never `UStepper` itself), Pagination (PageNumber, Cursor), Ordering, Quantity Selector, ReadMore, Empty state, LoadingIndicator, DesktopOnly, MobileOrTabletOnly, Socials, Anchor, ImgWithFallback, Error
- **Integrations** — `WebAuthn/`, `Language/Switcher`, Logout Button

## UI & Styling

- **Tailwind CSS 4** with `@nuxt/ui` v4 theme system. Primary color: neutral, neutral: zinc. Custom CSS variables: `--ui-secondary: #003DFF`, `--ui-bg`, `--ui-liked: #FF00BD`, semantic colors (success, info, warning, error) with dark mode variants
- `app/assets/css/main.css` — Imports `tailwindcss` with static theme + `@nuxt/ui`. Custom theme containers (`--container-main: 74.625rem`, `--container-8xl: 90rem`). `.article` typography class for blog/CMS content. A table in any rich text sits in a `.rich-table` box that `sanitizeRichHtml` adds and scrolls there, words whole, so no renderer makes a table itself a block or breaks its words. Reduced-motion support.
- **A part of the page in the other colour scheme.** Nuxt UI's own `.light` / `.dark` class on an element switches every token inside it, and every colour-scheme block is written for such a part as well as for `<html>`: `.light, :root` and `.dark` in `main.css`, `[data-design="volt"] :where(.light)` / `:where(.dark)` beside the Volt blocks, the store's theme as `html:root, html .light` / `html.dark, html .dark` (`themeCss`), and the accessibility toolbar's token preferences (high contrast, the readable font) as `:root.a11y-<name> :where(.light, .dark)` (`accessibility.css`): a forced part redeclares the faces and colours on itself, so a preference that sets one on `<html>` only would stop at it. A scheme token reads the per-element scales (`var(--ui-color-primary-100)`), never Nuxt UI's `--color-*` aliases, which `<html>` resolves once in the page's scheme. So a forced part takes the STORE's colours in either scheme, Volt's surfaces included, and the innermost class wins. `test/unit/shared/theme/schemes.spec.ts` computes the cascade from the real stylesheets (`test/helpers/themeCascade.ts`, each custom property resolved on the element that declares it) and pins what `<html>` computes (`test/fixtures/builder/theme-root-tokens.json`), so a page with no forced part paints exactly as before; `THEME_BASELINE_REF=origin/main pnpm vitest run --project=unit test/unit/shared/theme/schemes.spec.ts -t baseline` recomputes the pin from another revision's stylesheets. Content inside paints with tokens only: a named colour does not follow the scheme, and Tailwind's `dark:` variant follows the nearest `.dark` ANCESTOR, the page's included. High contrast is white on black in either scheme, so the variant (`main.css`) applies under `.a11y-contrast` too: a fixed light shade needs its `dark:` side to be readable there.
- **Bands that draw their own frame** (`pull_quote`, `partner_strip`, `contact_panel`) take their ground from `bandGroundClass` (`app/utils/bandGround.ts`): `default`, `muted`, `ink` (the store theme's dark scheme on either page mode), `primary` (a tint of its primary colour, on which muted text does not read) or `soft` (a wash of it, on which it does). Each has one of them when the section chooses none, and its `surface` choice offers the others; `PageSection/Band.vue` paints them too, for the sections that offer one. A design gives its bands a primary tint, cards and an accent of its own through optional tokens in its stylesheet (`--ds-band-primary`, `--ds-band-card`, `--ds-band-accent`, `--ds-on-band-accent`, `--ds-band-accent-hover`: the header of `bandGround.ts`), as `tenants/ekfyseosfyteias.css` does; without them its page's tokens paint. A store sets the two grounds of its bands in its own theme (`ground` and `ink` of each scheme, the only optional keys of `shared/theme/settings.ts`): `themeCss` writes them as `--ds-theme-ground` and `--ds-theme-ink`, and writes nothing for a store that sets none. A plain muted band (`PageSection/Band`, `BandBold`, a hero with no picture) takes the store's ground through `BAND_MUTED`, never a bare `bg-muted`. Never colour a section for one design in the section. A new one goes into `accessibility.css` too, or high contrast loses to it (`schemes.spec.ts`).
- **A long word or link never widens a page.** `body` has `overflow-wrap: break-word` (`main.css`), which every text inherits, so no text style says it again. A flex or grid box still counts the whole word in its least width: the one around a text a store writes takes `min-w-0`, or `w-full` where a column aligns it. `wide` stores in `test/browser` hold the texts (`WIDE`, `LONG_WORD` in `store.ts`): a new place for a store's text goes in there.
- **One rule between two sections.** A band on the plain ground has a hairline above and below it, `band-ruled` (`main.css`), and under another one it draws none above, on the page and on the editor's preview. A new section with rules takes that class, never `border-y`; one that has them on a desk alone (the bold newsletter, a card on a phone) takes `lg:band-ruled`, the only variant the band under it knows. A free section that holds the page's trail alone is no band: it has a trail's room and no rule (`isTrailAlone`). `test/browser/bandRules.spec.ts` holds it in every design.
- **The magazine look** (`look: 'magazine'`: `features_grid`, `media_text`, `story_timeline`, `image_gallery`, `cta_banner`, `blog_posts_grid`, `blog_posts_list`) is one frame, `PageSection/BandMagazine.vue`: a wide measure, large display headings (`PageSection/Headline`), dashed rules, no hairlines. It and `hero_banner`'s `layout` (`split`, `ring`, `card`, `type`: `PageSection/HeroBannerLayout.vue`) are choices every store has; ekfyseosfyteias's pages are drawn with them and it has no section component of its own. `features_grid`'s `marker` (`PageSection/Seal`) and `phoneLayout: 'row'` (`PageSection/PhoneRow`) work in either look. So do its `layout: 'uneven'` (`UPageColumns`, `unevenColumnsClass`) and what a card (`feature_item`) may hold: a picture (`CardPicture`), a link and elements of its own. A linked card is one link, in its title and laid over the card (`CardTitle`), its focus line inside the card, where no frame or swipe row clips it; what can be pressed in the card stands beside that link (`CardElements`), never inside it. On the tinted cards of the magazine look the elements take `TINTED_CARD_LOOKS`: the accent as text, or washed over the tint, falls under 4.5:1 there. `media_text`'s `imageBelow` (a setting of its own, since a storefront that does not know a value of a choice leaves the whole section out, and one that does not know a setting ignores it), `imageFit: 'whole'` (`pictureBox`) and extra `button` children work in either look too. These two blocks are the platform's page section and grid of cards (#599, #761): extend them, never add a `page_section` or a `page_card`. A look, layout or ground that a preset does not show is drawn for axe by name in `DRESSED` (`test/browser/store.ts`): add a new one there.
- **A band's `colorScheme`** (`light` | `dark`, empty to follow the page: `SECTION_COLOR_SCHEMES`, `builderField.colorScheme()`) is a setting of `hero_showcase` and of every product and article rail (`productRail`, `blogRail`); `colorSchemeClass` turns it into the class above plus `text-default` (`body` paints its text in the page's scheme), on the hero's section and on `PageSection/Band.vue` (its `colorScheme` prop), so no scheme is no class. A design that registers a section component of its own (`<type>@<schema>`) may draw fewer settings: the block's `editor.designSettings` lists the settings (and the static parts, by slot) each design's own component draws, and `test/unit/source-rules/block-design-settings.spec.ts` fails when a list and its component disagree. `test/unit/source-rules/band-content-follows-the-color-scheme.spec.ts` keeps the shared sections and the cards they hold on tokens; webside's own product card paints with named colours and `dark:` variants, so in a light band on a dark page it stays a dark card.
- `app/app.config.ts` — Component customization: extended avatar sizes (4xl-7xl), button 3xl size, chip 3xl size, secondary solid button variant, cursor-pointer defaults (button, switch, tabs, accordion), form field sizing, skeleton/breadcrumb theming, pagination/selectMenu/input/textarea full-width defaults. Icon mode: CSS with base layer.
- **A field has one shape in Volt** (`FIELD_SIZES`, `field()` in `app/utils/voltTheme.ts`): every kind, a list, a date, a number and a long text included, has the height of the button of its size (36, 44, 52 and 56 px), the same corners, line, text and focus, and room for an icon. A form's fields name no size, so they are all the standard 44 px; `lg` and `xl` are for a field alone beside a large button. Never give a field of a form a size, a colour or a height of its own: `test/browser/formPages.spec.ts` measures them.
- Component-scoped `<i18n lang="yaml">` blocks for translations (e.g., `error.vue`)

## Videos in rich text

YouTube's developer policies bind every page with one of its players. `sanitizeRichHtml` (`shared/utils/html.ts`), the one place an embed becomes a player, decides for every design: a video Django says is not Made For Kids (`embeddedVideos`, `madeForKids: false`) is a play button with a line under it linking YouTube's Terms and Google's Privacy Policy (`video_embed.*`, locked texts); any other YouTube embed, `null`, missing from the list and playlists included, is a link that opens it on YouTube in a new tab, said under its poster (`.embed-external`) with an external-link badge, and no player is embedded. No embed is ever wider than its column: the facade and the player take the iframe's box from `--embed-*` variables, and `.rich-embed` caps it at 100% and keeps its proportion; a percentage height takes 16:9, so a player laid out by nothing still has a box. A frame laid over what follows it (itself or a box around it out of the flow, as responsive embed codes do) keeps its lines after the positioned box in the flow around it, or the facade would cover their links. So every call of `useHtmlContent().sanitize*` takes the record's `embeddedVideos`: a renderer passes it down as a prop, a builder section reads it with `useSectionVideos()` (`PageSectionRenderer` provides the page's). Draw no rich text without it, and take plain text (meta, structured data, "is there anything to draw") from the stored text, not from the sanitised one, which holds the added line. The page editor's canvas also says why a video opens on YouTube.

## SEO & Performance

- **`@nuxtjs/seo`** suite: sitemap (the store's URLs added in-process by `server/plugins/sitemap-store-urls.ts`, an incomplete one answered 503, excludes account/cart/checkout routes, cached per host in Redis by the `/sitemap.xml` route rule, purged by Django; the Google News sitemap beside it is ours, `server/routes/news-sitemap.xml.ts`), OG Image disabled, Schema.org (minified), link checker (non-production). The module's canonical redirect is off (`seo.redirectToCanonicalSiteUrl: false`); `server/middleware/5.tenant-canonical.ts` enforces each tenant's canonical host
- **Route rules**: Immutable caching for `/_nuxt/**`, static assets, images, CSS/JS. CORS (`Access-Control-Allow-Origin: *`) only on `/_nuxt/**`. Custom headers for manifest, favicons. `/_ipx/` is excluded from prerender.
- **Experimental features**: `typedPages`, `asyncContext`, `inlineRouteRules`, `nitroAutoImports` (kept until evlog's `log` works without it), `emitRouteChunkError: 'manual'` (`app/plugins/chunk-reload.client.ts` loads the page again, at the address the visitor is on; Nuxt's own plugin took a failed start to `/`, nuxt 4.7. A page somebody has typed in stays while it and its form are live, and tells what is missing: `useLostPartNotice`. So does a page that says something is under way on it, whoever typed or not: `usePageHold().holdWhile(() => …)`, called by what would be lost or done twice if the page were loaded again (the checkout from the press until the order is answered and paid, a gift card's payment, a withdrawal or a store's form being sent, the editor's unsaved work and its uploads), and asked by all that loads a page by itself, a newer build and a consent taken back among it. Whatever loads a page again by itself does it through `loadAgainOnce`, never `reloadNuxtApp` with a `ttl`, which loads without end in a browser that refuses `sessionStorage`. The one load that asks neither is another account taking the tab (`auth.md`): it is forced, cannot repeat itself, and waits for nothing, since a shopper's order or form under way would go on under the new session (the page editor, with a staff session of its own, loses an upload under way). A link is no such case: the page it leads to is opened as a document whenever a script of it is lost, or the layout or frame it would stand in was).
- **Build-time version injection**: `runtimeConfig.public.version` is set from `packageJson.version` (imported from `package.json`) in `nuxt.config.ts`, exposing the `package.json` version to client and server at runtime.
- **Nitro**: gzip + brotli compression, minification, async context. Nothing is prerendered at build: the brand pages in `PRERENDERED_ROUTES` are SSR'd per store and cached with `swr`.
- **Resource hints**: one `preconnect` to the tenant's media origin, rendered at runtime by `setupPageHeader`, with no `crossorigin` (images load no-cors and only reuse a socket opened in the same mode). None for the static origin, which the browser never fetches from, none in the build-time head and no Google hints.
- **Client chunks** (`shared/constants/clientChunks.ts`, read by the `codeSplitting` groups in `nuxt.config.ts`): three groups over rolldown's automatic splitting, which alone makes one file per distinct set of lazy chunks that reach a module, whatever its size. `eager` is the entry's static closure, in the entry. `lazy-shared` holds the lazy modules at least `SHARED_CHUNK_MIN_ENTRIES` lazy chunks reach, so a library few pages use stays out by that rule alone. `route-boot` holds what a first render awaits before the page body can load: the route shells, the named middleware, `i18n.config` and the `default` and `checkout` layouts. Every visitor downloads the last two, so the build fails past `CLIENT_CHUNK_BUDGET_BYTES`: whatever a page file statically imports lands in `route-boot`, one more reason to keep it a thin shell, and a route or layout that cannot be one stays out of `ROUTE_BOOT_SOURCE`. `nuxt.config.ts` records what was measured and rejected, and why: `entriesAware` merging, `experimentalInlineCommonChunks`, and resource hints for these chunks. Measure a chunking change on real pages in a browser, in every design: `nuxt analyze` and the bundle analyzers stop at a page's thin shell and report the same size for every route.
- **Source maps**: none, client or server (`sourcemap: false`): nothing consumes them, and Nitro serves whatever sits in `public/`. For a one-off size attribution of a chunk, build locally with `sourcemap.client: true` and keep the maps out of the image.
- **The session on a cached page**: cached routes are rendered and replayed anonymously (`shared/constants/prerender.ts`) and the visitor's session arrives after the app resolves (`app/plugins/setup.ts`). A component hydrated LAZILY (`hydrate-on-visible`, the builder's `lazySection`) hydrates after that, so it draws the session through `useSessionAfterHydration()` (`loggedIn` and `user` stay the guest's until it has mounted), never the raw `useUserSession()`, for anything that changes what it renders. Its `Lazy…` children are async and hydrate after the parent has mounted, when the session is already the reader's: a `Lazy…` element names the session only in its own `v-if`/`v-else-if` (false on the first render, so it is created after mount and never hydrated), and a state that follows the session is two such elements, not one whose props do. `test/unit/source-rules/session-after-hydration.spec.ts` holds it for every component that uses the accessor, directly or through a composable that does. A component not on a lazily hydrated path (the account, checkout and cart pages are not cached; the chrome hydrates with the page) may read the session directly.
- **A page-builder section that fails takes only itself away.** `PageSection/Renderer.vue` draws each one in `PageSection/Boundary.vue`, a `NuxtErrorBoundary` with an empty error slot (compatibility version 5 turns `ssrErrorBoundary` on, so it holds while the server draws too): the page answers 200 with every other section, the failure is logged at `error` (`builder:section_failed` on the request's wide event; `vue:error` in the browser), and a page the server drew without a section is a degraded render that no cache keeps (`markDegradedRender`). Only an error that left the section undrawn (its setup, its render, an update) reaches that boundary: `PageSection/Body.vue` stops the others in the browser, where what the visitor sees is still good (a click handler's, reported as before; a script their connection dropped). On the editor's preview a section that failed keeps its mark, says so, and is drawn again on the next change of it.
- **A lost script is no failure of what a boundary is about.** Any other `NuxtErrorBoundary` holds a `ChunkFailureBoundary` around its content (the checkout called a lost lockers' window a payment error; `test/unit/source-rules/error-boundaries-let-lost-scripts-be.spec.ts`). What the server drew of a layout, a page body or a `<Lazy…>` component whose file is lost stays on the page: the project's patch of `@vue/runtime-core` (`patches/`).
- **The page builder's staff shell** — `app/pages/_builder.vue` (layout `builder`, `BuilderShell`, `useBuilderSession`): rendered in the browser (`<ClientOnly>`), `robots: false`, excluded from the sitemap, and in NO route rule, so `isCachedSsrRoute('/_builder')` is false: a per-request nonce CSP and `private, no-store`, never Nitro's page cache or the edge. It signs in with `?ticket=` (the ticket leaves the address before the exchange) or the session the browser already holds, and signs out; the editor itself comes later. It is a platform tool, not a store design: no variant, and its texts are in no store's text catalogue view.
- **The editor's library** (`Builder/Library.vue`, opened only through `useBuilderLibraryStore().open`) is a `UCommandPalette` whose own filter is off: its Fuse search knows no Greek endings, so rows are found by `searchBuilderLibrary` (`app/utils/builderSearch.ts`, shared with the icon picker). A block the library offers needs `description` and `words` in both label files, a schematic, and, when it stands among other elements, a place in `BUILDER_ELEMENT_GROUPS`. A refused row stays reachable with its reason: `aria-disabled`, never the palette's `disabled`.
- **The editor's number field** is `Builder/NumberInput.vue`, never a bare `UInputNumber`: the library drops the sign of the thousands from what is typed, so a Greek editor's "1.5" would be 15. It reads what is typed first (`writtenNumber`), by the marks and not by the language, with the rule the store admin has (Django's `core.utils.numbers`: change both together), and refuses with a sentence what is no number, no whole one, or two ("1.500").
- **The editor's AI assistant** — a second tab of the settings pane (`Builder/Assistant.vue`, the same component in the narrow screen's drawer), the top bar's labelled button (icon only where the bar has no room for its text; in the bar's "More" menu on a phone, with whatever else has no room there: `Builder/TopBar.vue`, whose right half is a container that lets go of the person's name, the shortcut's keys and the texts by its own width, after the store's name has given way; below `lg`, where it has a line of its own, the assistant's button is its icon), the section toolbar's "Ask the assistant", and Ctrl+K / Cmd+K (`defineShortcuts` in `Builder/Editor.vue`; the canvas forwards the key as its `assistant` message, and `useSearchShortcut` has no owner on the canvas surface). State is the `builderAssistant` store (`app/stores/builderAssistant.ts`): the conversation, held here and sent back with every ask, the SSE stream of the gateway's `POST /builder/assistant` through `/api/builder/assistant` (`createSSEParser`, an abort to stop), and what it answered. The assistant never writes: it answers whole copies (`proposal`, up to three `ideas`), `app/utils/builderAssistant.ts` turns them into changes against the document AS SENT (so an edit the person makes elsewhere is never reverted by a Keep), the panel lists them field by field with every language's text, and the canvas draws what keeping would make in place of the editor's copy (`Canvas.vue`, outlining the changed sections) without touching it. Keep applies the kept changes to the copy the person holds now through `store.change` (so undo works) and saves at once with `assistant: true` (`useBuilderAutosaveStore().keepFromAssistant`: pending saves first, the mark kept through retries); Django records the version as kept from the assistant, shown as "AI via the assistant" in the history. A result turns "Out of date" only when the node asked about (with its children and translations), or the whole document when none was selected, changed since the assistant read it. Asks come from the selected block's definition (`builderAssistantAsks`: translatable fields, media, links, children or lists, through `builderSettingsFields(definition, design)`), never from a design's name. With a section selected, the panel's scope switch (a radio group: section or **whole page**; the choice is the store's `wholePage`, so it outlives the panel closing, and picking another section or that section's own "Ask the assistant", `show('section')`, gives the ask back to the section) can send the ask about the open page instead (`nodeId: null`, the page's document, never its header or footer groups, which show on every page), with the page's own asks (`builderAssistantPageAsks`, missing translations only for a store that serves more than one language); with nothing selected the ask is about the page. The panel's no-profile and budget states come from `GET /api/builder/assistant`; the renewal date is printed as Django wrote it (`builderAssistantRenewalDate`). Nuxt DevTools (dev only) binds Ctrl+K itself and swallows it: use the button there. Under its input the panel says "Uses your brand voice" once the store has saved a brand guide (`inUse`: the gateway puts every saved guide in the prompt, its form of address at least), with a link to the editor's Brand voice panel (`panel=brand-voice`, beside Theme in the outline), where ADMIN and OWNER set the form of address, the never-translate terms and per served language the about, tone, things to avoid and examples, saved explicitly against `If-Match` with the history beside it.
- **A page from a design** — the assistant plans a page from pictures or an HTML file. The panel ("A page from a design") and `Builder/NewPage.vue` share `useBuilderReference` (the files, what is refused, what does not fit), `Builder/ReferenceField.vue` and the plan's review in the panel (`Builder/PlanReview.vue`): never a second copy for another entrance. The caps are the gateway's (`BUILDER_REFERENCE_CAPS`); the browser draws each picture again in a worker (`app/builder/referenceWorker.ts`), so nothing of its file's own data is sent, and the HTML is text, never drawn. `useBuilderAssistantStore().readDesign` gives the `review`, `buildPlan` sends it as an ordinary `change`; nothing is built before that, a retry reads the same design for the same page, and only `NewPage` makes a page. `Builder/Editor.vue` says once that a plan waits, since the panel may be closed. The plan is a model's reading of a stranger's file: text only, whole, and only block types this build knows. Every code of `BUILDER_ASSISTANT_ERROR_CODES` has its sentence in the panel, in both languages (`AssistantDesign.spec.ts`).

## A product's price on screen (`useShopperPrice`)

The price, the struck-through number and the "−N%" beside a product are the ones THIS shopper gets, a wholesale price included: `useShopperPrice` for one product, `useB2BPricing`'s `register` and `pricingOf` for a list. Never read `finalPrice`, `effectivePrice` or `priorPrice` off the product, or call `productCurrentPrice` or `productAnnouncement`, to show one. `test/unit/source-rules/prices-are-the-shoppers.spec.ts` refuses it and names the files that read them for something else (analytics, structured data, a cart line's own price).

## An offer's price on a product's page (`ProductOfferPrice`)

An offer that asks for nothing more is a reduction of that product's price (Directive 98/6/EC, art. 6a; Django's `docs/offered-prices.md` quotes the texts and holds every case). So its row in "Offers for this product" says what one piece costs with it (`price`), the lowest price of the 30 days before it began (`priorPrice`, through `ProductPriorPrice`), the percent between them and both per unit. Django works all of it out.

- **One component for every design**, `app/components/Product/OfferPrice.vue`; a design's `OfferRow` gives it the size of the price.
- **What a row says is `onProduct(offer)`** (`usePromotionOffer`), never `headline`, `conditions` or the offer's `name` by themselves. It goes by `standing`, what the checkout gives a cart of one piece: `PRICE` says the price, and the percent only when Django announces one; `OUTDONE` says that another offer gives as much; `UNAVAILABLE` claims nothing; `TERMS` (the offer asks for more, or is no price) says the merchant's own name, percentage and amounts. In the other three those could announce a reduction the law does not allow. `headline` stays right where an offer is announced in general (`/offers`, the checkout).
- **A row leaves the page at its `validUntil`**, and the answer is asked for again: the first end among the promotions its price rests on, one of which can be in the page's price and have no row. `endsAt` is the offer's own end, for the text alone.
- **An answer that says until when it holds** (these rows, the delivery date under the buy button) has one rule on each side: `useAnswerExpiry` in an open page, and `defineCachedRoute`'s `validUntil` option, so that no entry outlives it. Never a timer or a `no-store` of a route's own.
- **A shopper with a wholesale price of the product sees none of the prices**: `useProductPromotions` makes such a row `TERMS`, so no design has to ask.

## The price per unit (`ProductPricePerUnit`)

Wherever a product's price is offered, what a kilogram, a litre, a metre and so on of it costs stands with it: «8,67 €/λίτρο» (Directive 98/6/EC; decision 91354/2017 art. 2Δ and 78; Django's `docs/price-per-unit.md` quotes them). One component for every design, `app/components/Product/PricePerUnit.vue`, drawn where the price is, and only for a product whose store wrote what the pack holds (`pricePerUnit`, optional and nullable): without it a page is what it was. Its words are locked (`shared/constants/lockedTexts.ts`).

- **It belongs to the price THIS shopper sees**: `perUnit` of `useShopperPrice` and `pricingOf`, the wholesale one under a wholesale price. A cart line shows its own `pricePerUnit`. Django works the amounts out; the app never does.
- **In bold and as large as the price**: the caller gives it the price's own classes. A struck-through price has its own per unit beside it (`prior-amount`, `prior-class`): the prior price's, or the retail one above a wholesale price. A place that strikes no price passes none.
- **It may break after the slash and is never cut.** A box of fixed height (the bars that follow the shopper) makes room for it only while there is one.
- A variant's card shows the one of the pack its price is for, which need not be the lowest per unit.
- The structured data states the price once, in a `UnitPriceSpecification` with what the pack holds (`referenceQuantity`) and the day a sale began, and no `offers.price`: beside one Google ignores the specification. Only for the units Google knows, not for a wash or a dose, and in a unit that its two decimals keep right (0.018 m³ is 18 litres).
- The RSS feed gives it too, beside its price (`product:pricePerUnit`).
- An order, its emails and the price history show none: they offer nothing. The checkout's offer shows none yet, because the quote does not carry it.

`test/unit/source-rules/prices-show-their-unit-price.spec.ts` fails for a file that prints a product's price without it, and `test/browser/pricePerUnit.spec.ts` measures it in every design from 320 to 1280 px: a new place is added to its list.

## A date on the page (`ShopTime`, `useShopDate`)

Every date and time is written in the shop's time zone (`SHOP_TIME_ZONE`, Django's `TIME_ZONE`, one for every store), wherever the visitor is: `<ShopTime>` in a template, with `NuxtTime`'s props but the zone, `useShopDate` in a script, `shopDay` for a calendar day. Without a zone the server writes its own and the browser the visitor's: another day abroad, and a hydration mismatch (#863). `test/unit/source-rules/dates-are-the-shops.spec.ts` refuses any other way. The page editor is the exception: it writes the staff member's own time, and names the zone where they pick one.

A page also has to fit a 320 px phone. `test/browser/farAndNarrow.spec.ts` opens every page type in every design at that width, from New York, and names the element that is too wide: a new page is added to its lists.

## When a form tells what is wrong (`UForm`, `UAuthForm`)

At the press of its button and, from then on, as it is typed; never as a field is left. A press on the button leaves the field, and a line that came or went then would move the button away under the finger, so the browser would send no press (#952). `app/components/UForm.vue` and `UAuthForm.vue` take the place of Nuxt UI's two forms by their name, so every `<UForm>` follows the rule (`useToldAtThePress`) and a new one needs nothing. Their props, events and slots are the library's; set no `validate-on`. What a field says or shows once it is left waits until the press is let go of (`useAfterPress`): the rule holds its own checks so (a number field gives its number only then), and `FormStreetInput` its question and the number's own input. A field that changes its height as it is left does the same. A new form gets its line in `PLACES` of `test/browser/formPress.spec.ts`, which presses the button's upper edge from a wrong field in every design; one whose field puts something right as it is left goes in `PUT_RIGHT`.

## What the server draws stays (`ProductAssuranceLine`)

A cached page says the same to everyone, and the shopper's cart and session arrive in the browser: they change words in their place and never add a line or take one away. The delivery cost under the buy button is one line for as long as the page is open: the product's own price, or what the shopper's cart is short of (`useProductAssurances`), as tall from the first paint as the taller of the two (`room`). `test/browser/deliveryLine.spec.ts` holds it.

## Refusing marketing email (`MarketingOptOut`)

One unticked box, `app/components/MarketingOptOut.vue`, in every design and with no setting, beside every field that collects a shopper's address for an order or an account: the checkout's details step (with a saved address picked too, though no email field shows) and the email, passkey and provider sign-up forms. Ticked means NO to the marketing email a store may send without asking first (Law 3471/2006 art. 11(3)); it is neither the newsletter's box nor the cart reminder's, which ask for consent, and changes neither. The checkout keeps the tick in its form state (`marketingOptOut`, so it survives going back a step) and sends it with the order; a sign-up sends it as `marketing_opt_out` in the sign-up request itself (`useSignup`, `useSignUpByPasskey`, `useProviderSignup`). The sign-up forms share one choice (`useState`, `MARKETING_OPT_OUT_STATE`), so it survives going from the password form to the passkey one and back; a sign-out clears it. A shopper who ticks it and goes on with Google or another provider leaves the form behind, and the account may be made with no form at all: `keepMarketingOptOutForProvider` keeps the tick in the `marketing-opt-out` cookie (30 minutes, strictly necessary: the person's own legal choice, no tracking; named with the necessary cookies in `cookieControl` and the consent texts) as they choose the provider, on the sign-up or the login page (`useSocialProviders().signIn`, which every provider button calls), every form starts from it, and the proxies of the requests that can create an account send it to Django as `X-Marketing-Opt-Out: 1` (`marketingOptOutHeaders`; a form's own answer wins over it). A sign-in drops it. One Tap offers no choice of its own: its callback (`setupSocialLogin`) keeps the choice of this visit's sign-up forms the same way before it asks for the account, else it sends a refusal kept from this browser, if there is one. A new way to sign in with a provider calls `keepMarketingOptOutForProvider` too, never `useMarketingOptOut` outside a component: its initialiser would stay registered, and a sign-out would run it and bring the refusal back. The refusal is stored nowhere else, and no answer says whether an address refused. The label opens with the refusal, because the boxes beside it ask for the opposite; what still arrives is said under it. Its texts are locked (`shared/constants/lockedTexts.ts`). A new form that makes an order or an account carries the box.

## Legal guarantee (`LegalGuarantee/Reminder`)

Before an order, the shopper is reminded of the two-year legal guarantee with the European Union's harmonised notice (Directive 2011/83/EU art. 6(1)(l) and 22a; Implementing Regulation (EU) 2025/1960). One component for every design: a line under the buy row of the product page and above the order button of the checkout (the default `Checkout/StepPayment`; webside's sidebar), which opens `LegalGuarantee/Dialog` (its chunk and file are asked for then). A new order path carries it too. It shows nothing on a store with the `cart` feature off, and no setting hides it; its texts are locked (`shared/constants/lockedTexts.ts`).

The picture is the Commission's own colour SVG, byte for byte (`app/assets/legal-guarantee/`, a build asset so its address changes with its bytes; `app/utils/legalGuarantee.ts`): never edit, recolour, crop or draw it again (Annex I: none of its elements can be edited). The line's icon is a plain shield, not the notice's artwork. The text under the picture is the notice's own words, which a phone needs (an A4 page is too small to read there); `test/unit/app/utils/legalGuarantee.spec.ts` holds the files' hashes and the words together, so a new file from the Commission brings its words with it. The `GARAN` durability label (art. 6(1)(la)) is not shown: no product field says a producer gives more than two years free.

## The parcel of an order (`useOrderParcel`, `Order/Parcel`)

One reading and one component for every design, on the order's page and the confirmation. The number and the link are `trackingDetails`' alone, where Django names the parcel that travels: never `voucherNo` or `parcelId`, and never a courier's address written here. The shipment of ACS or BOX NOW speaks only of its own parcel, which staff may have replaced with another: its state, scans and label show while the order follows it (its number is the order's, or there is no number and the order has not left, `awaitsDispatch`), its station or locker while that courier has the parcel. A canceled voucher has no state, scans or label. The label is the order's own carrier's (`shipmentProviderCode`), and Django gives it to the signed-in owner alone: the order's page in the account asks for it (`withLabel`), the confirmation, which a guest reads, does not. A courier is named by its `tracking.<code>.name` or as staff wrote it beside the number; a provider's code (`flat_rate`) is never printed. A new courier with shipments of its own gets its line in `shipmentsOf` and its `tracking.<code>` texts.

## An earlier order that may already be paid (`payment_in_progress`)

Django answers an order with a 409 `payment_in_progress` and a `Retry-After` when an earlier unpaid order of the same cart was paid, may still be, or could not be closed. `server/api/orders/index.post.ts` passes the header on, `classifyOrderError` gives it its own words, and `useCheckoutSubmit` holds every submit for that time (`retryWait`, from `retryAfterSeconds`: seconds or an HTTP date, between 5 seconds and 2 minutes; counted to a moment on the clock by `useWaitCountdown`, at least a second per tick, so neither a page that slept nor a clock set back makes the wait longer). `Checkout/SubmitError.vue` (the checkout's failure alert in every design) counts it down on its retry button, below the alert because an alert is read out whole whenever it changes, and tells a screen reader when it starts and ends; the order button waits as long and says so under it. The answer names no order; the link is to the one this browser's checkout placed, only once Django confirms that it still waits to be paid (`readUnpaidOrder`, the reminder's own check), else there is none.

## Moving forward in the checkout (`useCheckoutStepForm`)

Whenever the checkout shows something else, the focus moves with it, in every design (`useCheckoutPlace`): to the open step of the stepper after a step, forward or back, and after the online payment view; to the heading of that view as it opens (`Checkout/OnlinePaymentView`). The control that was pressed may have left with what it stood in. A control that stays while its press is answered (the order button, the payment's retry) is `aria-disabled`, never `disabled` or `loading`, which drop the focus. The browser then lets a press and Enter in a field through, so what refuses them is the action itself: `orderHeld` of `useCheckoutSubmit` is the one rule of when no order can be sent, which the button shows and `onSubmit` obeys. A refused order takes the page to its top, where its reason stands (`bringAlertIntoView`; a phone's order button is far below it), and the focus stays on the button (#994); a shopper who left the checkout meanwhile is not moved.

Every way forward is ONE native `submit` of the form of the step on screen, in every design: the page's button (`type="submit"` with the step's `form` id, `CHECKOUT_STEP_FORM_ID`), Enter in a field (the browser presses that button), the stepper's forward jump and the retry of the failure and the stock alert (`requestSubmit()`). The step's `UForm` validates and its `@submit` / `@error` say what follows, so a rule about leaving a step goes there (the delivery step's missing pickup point and stale method: `useCheckoutShippingStep`), never in the button's click. Never call `UForm`'s own `submit()` for it: that fires no `submit` event, and Facebook's and Instagram's in-app browsers save what a shopper typed only on that event (#766). The button is a plain `type="button"` until the page has hydrated, or a tap before that would post the shopper's details to the page and reload it. A region the delivery step accepted and a later read of the list no longer holds (its retry) sends the shopper back to that step with the reason, and no order goes without one (`useCheckoutSubmit`). One order however often the payment form is submitted is `useCheckoutSubmit`'s `orderHeld`, not the button. The details step keeps what was typed or filled before it hydrated (`useKeepTypedBeforeHydration`), as every form the server draws does: a new form with text fields calls it too, before its first `await` (`useKeepTypedInAuthForm` for a `UAuthForm`, which holds its own values), or `test/unit/source-rules/typed-text-survives-hydration.spec.ts` names why it need not. It keeps named text, pin and number fields only, so a control it cannot keep (the settings' date field) takes no input until the page is live (`readonly` until `onHydrated`).

## Delivery limits and pay ways (`Checkout/DeliveryAndPayment`)

Where the store delivers, with any limit, and how it takes payment are said before an order (Directive 2011/83/EU art. 8(3); ν. 2251/1994 art. 3δ(3)): beside the cart page's checkout button and above the form of the checkout's first step, in every design. A new way into an order carries it too. Everything is read (`useShippingPolicy`, `useStorePayWays`), never typed, and its texts are locked. `app/utils/deliveryLimits.ts` is the one reading of a policy: a country without a home-delivery row is pickup points only; one whose every home row names regions is served at home there only (unless they add up to the whole country, `homeReachesEveryRegion`); a country-wide home row leaves out its `excludedRegionCodes`, and a region is unreached when no carrier gets there; a carrier's row for a region applies there instead of its country-wide one, so a region that carries less is said; and a weight is stated for a kind only when every row of the kind has one. The pay ways are those some delivery takes (`payWayKeys`), and a country that takes fewer is named with its own. A policy or a pay-way list that cannot be read says it is shown during checkout, and holds nothing up. The footer, which the checkout has none of, lists the pay ways through the same `app/utils/acceptedPayments.ts`.

## Street and number (`FormStreetInput`)

One field in every form that asks for an address (checkout, invoice, address book, wholesale profile), in every design, because browsers hold "Ερμού 12Α" as one line and HTML has no token for a house number (#767). The API keeps two, so the form's state does too: `FormStreetInput` draws the label, the input and the error, and splits the line into `street` and `streetNumber` on every change (`splitStreetNumber`, `app/utils/streetNumber.ts`, the one split). White space of any kind and length is read as one space (`singleSpaced`), and the input takes a line as long as both fields together (`STREET_LINE_MAX_LENGTH`), so a paste is never cut before it is split; the form's schema holds each part to its own limit. Nothing on screen is rewritten while it is typed. Schemas, order bodies and Django's field errors keep both names; an error on the number shows on this field (`number-name`).

The split follows Django's (`split_street_line`, `src/country/address.py`): a floor, a flat or a bell in the line, or a second number that is not the name's own ("28ης Οκτωβρίου", "Λεωφόρος 62 Μαρτύρων"), is never taken apart, because a wrong number sends the parcel elsewhere and nothing on the form would show it. `test/unit/app/utils/streetNumber.spec.ts` holds Django's own cases: change a rule on both sides.

A line whose number cannot be told ("Ερμού 12, 2ος όροφος", "Οδός 25 7", "Πλατεία Χωριού") leaves the number blank, the form's rule refuses it, and the field asks: with a number input of its own when the line holds a digit, filled in when the line can mean only one number, right after the street's name (`houseNumberIn`; a line that starts with a number, a distance and anything after a unit's word are never guessed), and with a box for a street that has none. The box stores `NO_STREET_NUMBER` («χωρίς αριθμό»): Django refuses a blank number and the voucher prints it. The box shows only while that is what is sent, and an answer goes with the line it was about. A number that came with an address stays its number while the line still ends in it (`splitKnownStreetNumber`).

A number found inside the line leaves the street, or the address would say it twice. What follows it ("Ερμού 12 ορ. 3") moves to the form's second address line, before what is there, once the shopper leaves the field (`v-model:address-line2` with `address-line2-name`: the checkout's delivery address and the address book). The invoice address and the wholesale profile have no second line in the API, so there it stays with the number ("12 ορ. 3"), printed as it was typed, and the number's input holds all of it. In every form a number corrected in that input replaces the old one in the line and keeps what follows it (a number typed alone too), so the street never holds a number the input has replaced. What the field put on the second line it takes back when the line is cleared or autofilled, has another such text, or is left with neither the street nor the number it had (`isSameAddress`: anything else is a correction); the shopper's own words stay (`withoutRest`). A form that keeps the line longer than it draws the field keeps what was moved with it (`v-model:moved-rest`: the checkout's `formState.movedRest`, never sent). An address saved with the number in both fields and picked without an edit is sent with it once (`sayNumberOnce`), and the delivery step judges the address as it is sent (`deliveryStreetOf`, `billingStreetOf`), or the order would refuse what the form accepted. The courier's look-up gets the street and the number alone (`streetForLookup`), and applying its suggestion puts what was left out on the second line. `test/fixtures/streetLines.ts` is the table of lines and their parts: add the line that surprised you.

The question appears once the line is left, whatever the form has said (a press that leaves it is let go of first, and a number found in the line is in the form by its click), after Tab (or a phone's "next") has already moved the focus on: the number's input takes it back, unless the shopper has pressed, typed or had the line filled since.

A form drawn by the server clears the saved number when the street is among what was typed before the page hydrated (`useKeepTypedBeforeHydration`): that field holds the whole line.

A page prints an address through `joinStreetNumber` or `addressLine`, which leave that text out, an order's too: never print Django's `fullAddress`, and never join the two by hand.

## Checkout pricing (`useCheckoutQuote`)

`useCheckoutQuote.ts` is the checkout's one pricing path: Django's quote (`POST /api/cart/quote`) of the order the form would place. The summary, «Pay …», the delivery cards (`shippingOptions`), the pay-way fees (`payWays`, `useQuotedPayWayOptions.ts`) and the points cap (`freeThresholdValue`) print it as it came, nothing is priced in the app, and the order sends its `expectedTotal` and `cartDigest` (as `expectedCartDigest`; the quote carries the pickup point so the two digests cover the same order), so Django creates it only at that total and of that cart (a 409 `total_changed` or `cart_changed`, told by `code`, refreshes the cart and the quote and says what changed; the next click accepts it). The order button waits for a total to accept, and a submit without one does nothing: no order is placed at a total or a cart the page did not show.

## A line the checkout refuses (`cartLineProblem`)

One rule says what is wrong with a cart line (`app/utils/cartProblems.ts`), by the two fields in which Django says what its checkout judges the line by: the store sells the product no more (`isPurchasable`), or this cart can have none of it, or fewer than the line asks for (`availableQuantity`, which is the stepper's most units too, closing it at none, and all the buy button goes by once the product has a line: `useProductAddToCart`). Never judge a line by its product's `active` or `stock`: they leave out a deleted product, what other carts hold, and what the shopper's own unpaid order gives back. `cartStore.problemLines` and `hasProblems` are that rule over the cart: they hold every way to the checkout back, and `canCheckOut` adds that there is something in it. A checkout opened with another cart returns to the cart page (`middleware/checkout-admission.ts`, the one way in), and so does an open one, whichever read finds out, until there is an order (`useCheckoutSubmit`; no design watches for it itself; what the payment ended with goes along in the address, and `usePaymentReturnNotice` says it there or in the checkout). Two shared components say it in every design: `Cart/LineProblem` over the line, on the page and in the drawer, and `Cart/Problems` over them all, by name. None to have is of now, never "sold out": every unit may be held by other carts, for minutes. A product that is not sold has no Undo once removed.

So what the store holds grows old by itself, and is read again without a timer: when the cart page or the drawer opens and when the tab is shown again (`useFreshCart`, called by the page and the drawer, for every design; a new place that shows the cart calls it too, and one read serves them all), as the shopper enters the checkout, and after a quantity, a reservation or an order that Django refuses for the product, so the line says why. The first page of a visit keeps the cart its server read until it is live, then reads it (`plugins/setup.ts`). A read says what it found (`CartRead`): that there is no cart any more, emptied in another tab, is an answer the store takes; only a failed read leaves the cart as it was.

What waits for such a read and then moves the shopper asks `useStillHeadedTo` first, or `useStillOnPage` from an open page: they may have chosen another.

Django refuses a new product to a full cart (`cart_line_limit`, a 400 with its sentence): nothing in the app counts lines, and whatever adds shows that sentence through `useApiError` as any other refusal.

## What was left out of the cart (`useCartNotice`)

`mergeWarning` of a cart tells in one answer, and never again, that products of another cart did not fit, at a sign-in or by a link. Every answer with a cart goes through `tell` as it arrives, before the store may drop it for a newer one (`takeCart` and `readCart` in `stores/cart.ts`; a new way to a cart goes through them). Only the fact is read off it: the sentence is the storefront's (`cart.left_out`), in the language of the page that says it, which need not be the one Django was asked in. The browser says it at once. A server render cannot: the page may still become a redirect, and a toast in its payload would be lost, so the fact goes in the `cart-notice` cookie, as does that of a cart link (`openCartLink`), and the first page that is live says it and drops the cookie (`plugins/cart-notice.client.ts`). The cookie has one value and never a text: a page reads it, so a site under the same domain can write it. Never read it off the cart the store keeps. `test/browser/cartNotice.spec.ts` holds the four ways in every design.

## Opening the cart drawer (`useCartDrawer`)

`show(pressed, addedName)` takes the control that was pressed, and closing gives it the focus back; one that is gone gives it to the page's content (`focusPlace`). Name the control from the event (`currentTarget`; a Nuxt UI menu item's `onSelect` gets Reka UI's event, whose `detail.originalEvent` is the press), never from `document.activeElement`: Safari gives a pressed button no focus. `test/browser/buttonActions.spec.ts` presses the way Safari does.

## The checkout's offer (`Checkout/Offer`)

One product the summary offers to add, under its lines, in every design (one component, the sidebars' `offer` slot): the quote's `checkoutOffer`, which Django sends only while the store's `CHECKOUT_OFFER_ENABLED` is on and an automatic "buy X, get Y" promotion gives one product the cart lacks. Both prices are Django's: `offerPrice` is what this cart's products cost more with it, `price` what one unit costs alone. Goods sold by weight, volume and so on say in brackets after each of the two what a unit costs (`pricePerUnit`: `amount` is that of `offerPrice`, `priorAmount` that of `price`), as two `ProductPricePerUnit` and never one with a `prior-amount`, which would strike the second through. It is a tied offer, not a price reduction (Commission notice 2021/C 526/02), so its line says the condition («μαζί με την παραγγελία σας, μόνο του …», locked with the line above it) and never a percentage, a struck-through price, a countdown or the promotion's own name, which a store may have written as "-50%". Only the press adds it (Directive 2011/83/EU art. 22).

**Stock.** The checkout holds stock only inside a submit, for the whole cart as Django has it then, whatever the pay way, and lets it go unless the order was placed. Django finds a cart's holds by the cart, never by the ids the page keeps; a line without a hold takes free stock under lock or the order is refused, and an order for a cart the shopper was not shown is a 409 `cart_changed` (`cartDigest`). So a line added late needs no hold of its own, as long as an add and a submit never overlap: `useCheckoutSubmit`'s `addOffer` does nothing while an order is on its way, and `onSubmit` nothing while a product is being added. The offer is gone once the order exists, and while an attempt's outcome is unknown (no answer, a 5xx): Django may hold that order, and a changed cart gets a new idempotency key, so the retry would place a second one. Back from the payment page it shows again; the next order replaces the unpaid one, or Django refuses it as `payment_in_progress`.

After the add the row leaves with its button, so the line that says it was added takes the focus (never the button's `disabled` or `loading`, which drop it), unless the shopper moved on. A refusal is Django's own sentence in that place, once the cart and the quote were asked again.

## Checkout legal texts (`useCheckoutLegalTexts`)

A gift card purchase (`useGiftCardPurchase`) sends the same `legalDocuments`, under the same notice (`Checkout/TermsNotice`, whose `purchase` prop picks the words that hold for an order or a gift card), and starts no payment while a text changed or cannot be shown; what follows of an order holds for it. Every order sends `legalDocuments`: each checkout legal text (Django's `CheckoutLegalDocumentEnum`) with its `contentHashes` version in the order's language. The checkout reads those versions alone, in the browser (`server: false`) under its own key (`checkout-legal-versions-<slug>`), so its server render waits for neither page and its payload carries no legal text. It reads them from the cached route the links' new tab renders (`/api/content-pages/<slug>`); what keeps that copy current is Django's `page_config` purge, about ten seconds after an edit, and if the purge fails the page a link opens (`/terms-of-use`, `/privacy-policy`, cached `swr: 3600`, which serves an expired copy once more, with Cloudflare's copy on top) can show the old text for an hour or more while the order sends the version it read. A version read past the cache wins over the first read, which may settle after it. A text with no version in that language is read again past the Nitro cache (`/api/content-pages/<slug>?fresh=1`, honoured for the checkout legal texts only); still none refuses the order in the page with `legal_document_unavailable`'s words, never a guessed version or an order without the field; a text the same read found in another version than the shopper was shown is linked as changed by the first later submit that holds every text. A 409 `legal_document_unavailable` marks the text it names to be read that way by the next click, rather than sent again for the same refusal. A 409 `legal_document_changed` reads the named texts fresh and the terms notice of each design (`Checkout/TermsNotice`) links them above the order button through the one shared alert (`Checkout/LegalTextsChanged`, its texts locked like the notice's); the shopper's next click is the new acceptance and sends the new versions, read then if the read after the refusal failed, and never compared again with the version the page held. The versions stay out of the idempotency fingerprint, like the expected total.

## Notices on a customer's device (web push)

Order, parcel and back-in-stock notices on a signed-in customer's own browser, in every design. Offered while the store's `webPush` feature is on AND `vapidPublicKey` is not empty; a store without customer accounts has neither. Django's side is its `docs/web-push.md`; the storefront's routes are `server/api/notification/push/**` (all gated on the feature but `unsubscribe`, which Django takes while push is off too).

**One composable says what a browser can do** (`useWebPush`): `unavailable`, `homeScreen` (iPhone or iPad in a normal tab), `refused`, `off`, `on`, `busy`. A component draws from that state and never reads `Notification` or `PushManager` itself. It is drawn twice, by one shared component each: the settings card (`Account/Notifications/PushSettings`, on the account's Notifications page) and the one offer after a purchase (`Checkout/SuccessPushOffer`, below the order's own news; closing it is stored nowhere, and a browser that refused is not asked again).

What each of the two says is sent is what the shopper's permission rests on: the card's `lead` and `switch` and the offer's `lead` are locked (`LOCKED_TEXTS`), titles and buttons are the store's to reword. A new kind of notice changes both sentences.

**Never without a press.** The browser's question is asked only by `enable` from a click, with nothing awaited before `Notification.requestPermission()` (Safari shows the question only while the press counts). The shopper is noted before the question, and nothing is registered for whoever signed in while it was open. No page load asks it or registers the worker: the notifications socket's `useWebNotification` takes `requestPermissions: false`, since VueUse asks by default. While this browser has push on, the socket shows no system notice of its own (the toast and the bell stay), so one event never shows two.

**Django's list decides.** A subscription Django refuses is taken back. The settings page (`sync`) drops the browser's subscription where Django does not list this browser as `current` (removed from another device, or an unsubscribe that failed): sending it again would switch notices on without a press. A listed one made with another key than `vapidPublicKey` is dropped and made again.

**A sign-in's end takes the device with it** (`app/utils/webPush.ts`). A sign-out this tab asks for tells Django while the session still counts (`forgetPushDevice`, `PUSH_FORGET_TIMEOUT_MS` at most). The auth plugin calls `dropFormerShopperPush` wherever it learns that nobody, or somebody else, is signed in:

- once a page's session is read and is a guest's: a sign-in that ran out, or was ended from another device, while no page was open has no `auth:change` to say so. A session that could not be read drops nothing;
- at every end of a sign-in, before the session is ended;
- on a sign-in and on an account swap, where somebody signed in keeps a subscription Django holds for their session.

It drops what the page read for the former shopper, closes the worker's notices on screen and unsubscribes. The browser and its push service answer in their own time, so a sign-out never waits for this, and nothing else (a sign-in's navigation, a swap's reload) waits longer than `PUSH_DROP_TIMEOUT_MS`, the Django ask (`PUSH_ASK_TIMEOUT_MS`) included. Until a page of the store is opened in that browser, only Django can stop sending. A browser without the notification permission is not looked at further (a subscription and a notice both need it, and taking it back ends the subscription); with it, the worker's registration is looked up, never made. A new way to end a session goes through `deleteSession`.

**The worker** is `public/push-sw.js`, written by hand and served as it stands: `install`, `push` and `notificationclick` only, no `fetch` handler, no cache, no import. It is sent `no-cache`, and `no-store` to Cloudflare (`ORIGIN_ONLY_CACHE_HEADERS`, its route rule in `nuxt.config.ts`), so the browser's next check finds a changed worker, and `skipWaiting` on `install` puts it in charge without waiting for the store's tabs to close. A push it cannot read still shows a neutral line, and it opens no address of another origin. A press focuses a tab that is already at the address, else opens a window: it never sends an open tab elsewhere, which may be placing an order, paying or editing a page. Its icon is `/favicon/**`, which is the store's own or a 404. The private preview shows the switch off and registers nothing.

`test/browser/webPush.spec.ts` runs the production build in the whole Chromium (the headless shell shows no notification) with the subscription stubbed.
