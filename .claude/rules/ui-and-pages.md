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
  - "app/utils/routeGate.ts"
  - "app/utils/route.ts"
---

# Components, layouts and pages

Read this before you change a component, a layout, a page or a route middleware. It holds what every such
change needs: the store designs, how a page is put together, links, feature gates, images and styling.

Rules for one subject load with the files of that subject. Read one yourself before you touch them from
elsewhere.

| Subject | Rule in `.claude/rules/` |
|---|---|
| Sections on pages, templates and anchors, header, footer, page trail | `page-templates.md` |
| Cart, checkout, account and sign-in templates, private previews | `private-pages.md` |
| Page-builder section components: failures, bands, looks | `page-sections.md` |
| Tokens, colour schemes, fields, bands | `styling.md` |
| Videos and other rich text | `rich-text.md` |
| Prices, offers, price per unit | `prices.md` |
| The checkout | `checkout.md` |
| The cart | `cart.md` |
| Street and number fields | `addresses.md` |
| Failed requests and forms, typed text | `errors-and-forms.md` |
| The session and the cart on a cached page, work that holds a page | `cached-pages.md` |
| SEO, caching, chunks, reloads | `loading-and-seo.md` |
| Page-builder blocks, elements and store forms | `builder-blocks.md` |
| The page editor | `builder-editor.md` |
| Web push notices | `web-push.md` |

## The `webside` design

A **design** is a store's own presentation: its markup, layout and styling. There is the default design,
webside's (`app/components/variants/webside/**`) and ekfyseosfyteias's
(`app/components/variants/ekfyseosfyteias/**`).

- **Every platform feature, fix, piece of logic and admin tool reaches every design.** A feature that
  works in the default templates and not in webside's is not done.
- **A design owns its look, not its behaviour.** Never restyle, translate or re-lay-out its files by
  accident, for example with a lint auto-fix or a shared refactor. Changing the look on purpose is normal
  work.
- **A change of behaviour lands in both trees.** This covers what a component does, which data it reads
  and which gate it applies. One `trees()` spec covers both.
- A render that was not meant to change stays byte-identical. Check it with `scripts/capture-ssr.mjs` and
  `scripts/diff-ssr.mjs` against captures of staging.
- `test/nuxt/variants/webside/design-render.spec.ts` pins webside's markup. Change its snapshots only when
  the design is meant to change.
- **The webside tree makes no request of its own.** Every fetch lives in a composable that both trees use,
  so a fix to the default reaches webside. `test/unit/source-rules/webside-fetches-nothing.spec.ts` fails
  on `$api`, `useApi`, `useLazyApi`, `useRequestApi` or `useAsyncData` under `variants/webside/`.

### Names in the webside tree

`nuxt.config.ts` registers the tree with the prefix `Webside`.

- Inside it, prefix every reference to another webside component: `<WebsideProductCard>`,
  `<LazyWebsideSearchInput>`, `resolveComponent('WebsideBlogPostCardMobile')`. An unprefixed
  `<ProductCard>` silently takes the default card.
- References to shared components stay unprefixed: `U*`, `Anchor`, `ImgWithFallback`, `TenantLogo`,
  `DynamicForm`, `Cookie*`, `Chat*`, `MobileOrTabletOnly`, `DesktopOnly`, `FormPhoneInput`,
  `FormStreetInput`, `FormCountryFlag`, `UserAvatar`, `CheckoutHostedPayment` and the locker and map
  pickers.
- `test/unit/source-rules/webside-isolation.spec.ts` fails on an unprefixed reference.
- `variants/webside/AccountArea/` holds copies used by the account, re-authentication and newsletter
  confirmation pages alone (`WebsideAccountAreaProductCard`, `WebsideAccountAreaPageWrapper` and others).
  Use them for those pages only.

### Choosing what a design draws

- A store with its own design registers `page:<key>@<schema>` or `chrome:<slot>@<schema>` in
  `app/utils/variantRegistry.ts`. `test/unit/app/utils/variantRegistry.spec.ts` fails when a webside page
  or chrome key loses its entry, which would hand webside another design.
- **A shared section draws a design's own controls and cards through a part**, never through a webside
  copy of the section. `resolvePart(key, schema)` answers the design's component and how its props are
  spelt from what the shared component knows (`DesignPartInput`). A design with no
  `part:<key>@<schema>` entry gets the platform's. `useDesignPart` reads one.
- Webside's parts are its product card, product grid, post cards, category slider, recently viewed rail,
  picture carousel, buy button and restock alert. So a setting added to a section works there at once.
- **Reviews are one implementation for every store.** Webside's product page, product cards and "My
  reviews" page mount the shared review components, styled with webside's tokens.
  `page:account-reviews@webside` is only its page frame. A shared review component uses tokens and Nuxt
  UI classes, never a `--volt-*` variable. A webside touch is a prop or a slot, never a copy.
  `test/unit/source-rules/reviews-are-one-implementation.spec.ts` holds it.

## Page files and variants

**A public page file is a thin shell.** It keeps only what Nuxt reads from page files at build time:
`definePageMeta` (layout, middleware, `validate`) and `defineRouteRules`. It renders
`resolvePage('<key>', tenantStore.schemaName)`.

- The body lives in `app/components/Storefront/<Body>.vue`: data, 404 and 503 handling, `useSeoMeta`,
  `useSchemaOrg`, the template and its `<i18n>` block. A design's own body lives under
  `app/components/variants/<schema>/`.
- Never put `definePageMeta` or `defineRouteRules` in a body, where they do nothing. Never put visitor
  markup in a shell.
- ESLint bans page macros under `app/components/**`. It also requires `useBuilderPage` and
  `useBuilderSections` to be awaited, alone or in an awaited `Promise.all`.
- Pages that differ only by a constant share one body, which takes it as a prop: `Legal.vue` takes
  `route`, and `BrandPage.vue` and `TemplatePage.vue` take `pageType`.

**Chrome** (frames around pages) resolves the same way, with
`resolveChrome(slot, schema)` in the layouts.

| Slot | Draws |
|---|---|
| `navbar`, `footer`, `mobile_nav` | The site chrome. The header and footer are placed by `Chrome/SectionGroup.vue` alone (`page-templates.md`) |
| `checkout_header`, `checkout_frame` | What `layouts/checkout.vue` draws around the checkout |
| `account_shell` | The signed-in account pages' frame: banner and sidebar |
| `auth_frame` | Around sign-in pages of a store that keeps the default layout: nothing on the platform, the `AUTH_PANEL` photo beside the page in webside's |
| `page_frame` | Breadcrumb and sections shell of a builder page. It also draws the h1 the brand page hands it (`heading`) where no section has one |

- Optional chrome that only some designs offer resolves through `resolveOptionalChrome`, so the other
  designs never download it. The accessibility toolbar of ekfyseosfyteias is one, opened from
  `Chrome/SkipLink.vue`.
- Every store layout and the default `ErrorScreen.vue` open with `Chrome/SkipLink.vue`: the link past the
  header, then the toolbar's button. A new store layout starts with it (`test/browser/firstStops.spec.ts`).

## Layouts and middleware

| Layout | Used for |
|---|---|
| `default` | Public pages: header, mobile bottom navigation and footer |
| `auth` | Sign-in flows whose page files name it, and webside's |
| `auth-split` | The Volt sign-in frame: an ink panel beside the form. A page file cannot name it per store, so `design-layout.global.ts` swaps it in for the sign-in pages (`isAuthPageRoute`) of a Volt store |
| `checkout` | The checkout |
| `builder` | The page editor (`builder-editor.md`) |

Global middleware:

- `0.navigation-target` records the page being navigated to, for error reports.
- `0.private-preview` and `0.share-preview` keep previews as documents of their own.
- `auth` sends signed-out users away from protected routes, and `identity` hydrates the session.
- `design-layout` sets the layout a design draws a kind of page in (`resolveLayout`, with
  `setPageLayout`).
- `locale-available` 404s a locale prefix the store does not serve. It lets everything through until the
  store config has resolved.
- `saved-language` (server only) redirects a signed-in shopper's address without a language prefix to
  their saved language. A prefixed address stays. A page cached signed out switches in the browser.

Named middleware: `guest` takes a signed-in shopper from a sign-in page to their account, and
`checkout-admission` guards the checkout. The `<feature>-enabled` files are one line each,
`createFeatureGate(<feature>)` (`app/utils/routeGate.ts`): a hard 404 unless the store has the feature
(`b2b-enabled` gates `wholesale`).
They are synchronous, make no request and have no fallback. Every page under `/account`, sign-in
included, names `customer-accounts-enabled` first. The gift card pages also name `catalogue-enabled`, and
`/checkout` also names `cart-enabled`.

Page and layout transitions are off in `nuxt.config.ts`.

## Store features and preferences

`TenantConfig.features` is Django's answer for each optional feature, plan flag and store settings
together (Django's `docs/store-features.md`). **The storefront reads it and nothing else.**

| Where you are | Read a feature with |
|---|---|
| Component, composable, route middleware | `useStoreFeature('loyalty')` |
| Nitro route | `eventStoreFeature(event, 'blog')` |
| Only a tenant object | `storeFeatureOn(tenant, name)` (`shared/utils/storeFeature.ts`) |

Feature names come from the generated `StoreFeatures` type.

- Never combine a plan flag with a setting, copy a setting's default, or add a fail-open or fail-closed
  fallback. The answer is in the tenant payload: it is known on the server and costs no request.
- Gate a feature's request with `enabled: useStoreFeature(...)`, never `immediate` (`AGENTS.md`, "App
  fetchers").
- **A store without `cart` or `catalogue` makes no request to that API.** Django answers 404, and every
  refused request (`feature_gate:refused`) pages the team. Gate the request with `enabled`, or skip the call in a store or
  composable. A page that exists only with the feature is gated by its middleware instead.
  - `catalogue` covers product rails, hero product chips, category and brand lists, the searches, the
    saved products, the RSS products and the sitemap's product URLs.
  - `cart` covers every action of `stores/cart.ts`, the cart claim route and the checkout page.
- `shared/utils/gatedRoutes.ts` is the one table the sitemap and the menus read.

**Preferences** are presentation choices only (`mobileBottomNav`, `stickyAddToCart`, `recentlyViewed`,
`demoAccount`). `cart` and `catalogue` are features, not preferences.

- Read one with `useStorePreference(name)`, or `storePreferenceOn(tenant, name)` in a plugin, which runs
  before the store is filled: `storePreferenceOn(useTenant().value, name)`
  (`shared/utils/storePreference.ts`).
- Both trees read them this way. `test/unit/source-rules/store-features-one-rule.spec.ts` fails a feature
  or preference read from settings or a plan flag.

## Links and addresses

**`localePath` takes a route name or a location, never a path string.** With typed pages its argument is
typed as a name of `RouteMapI18n` or a location object.

| Target | Write |
|---|---|
| A fixed page | `localePath('products')` |
| A URL built by a helper | `localePath({ path: productUrl(…) })` |
| A path known only at runtime (menu, notification, breadcrumb) | `pathLocation()` (`app/utils/route.ts`), which keeps `?query` and `#hash`. A bare `{ path }` drops them |
| A link a store wrote, maybe another site's | `useLinkTo()`. `localePath(pathLocation(url))` would turn an external URL into a store route |

**A stale slug is redirected.** The id names the record, so `/products/2/any-slug` would render.

- A page declares its address with `useDocumentLocales().declare(locales, path)`, as product, category,
  blog category and blog post pages do. It then answers a 301 to `path` when another was asked for,
  keeping the language prefix, query and hash. Never write such a redirect by hand.
- A share link (`useBuilderSurface()` is `share`) never redirects. It draws the record at
  `/_builder/preview/<token>/<slug>`: a 301 would leave for the live page and stay in the browser cache.
  The link's `?page=<slug>` moves into the path as it opens, so the page's own `?page=2` and filters never
  replace it.

**A share link is a document of its own** (`middleware/0.share-preview.global.ts`).

- Whatever leads out of it, or into it, loads anew. So the draft's menus and texts stay behind, and Django
  is asked for the link each time.
- The next page is told the store's origin as referrer, never the link's address, which holds its token.
- In a frame, where an AI app shows a draft, a link to the store does nothing
  (`keepShareFrame`), because the store's pages refuse to be framed.

## A page of a list is its own request

A `useApi` whose query names a `page` or an `offset` takes no `key`. Nuxt then keys it by address and
query, so an answer belongs to the page it was asked for.

- One key for all pages makes page 1 show page 2's answer.
- A key of ours also hides the page's own payload, so the list is asked for twice.
- `test/unit/source-rules/paged-lists-have-no-key.spec.ts` refuses one.
- While a page of products loads, `useProductListing` gives no list: the grid shows skeletons and the page
  links stay. The filter counts stay from the last answer.

## Images

- `app/providers/mediaStream.ts` builds the URLs of the media service:
  `/{src}/{width}/{height}/{fit}/{position}/{background}/{trimThreshold}/{quality}.{format}`. It encodes
  Unicode for social crawlers. Local images use IPX.
- Its `baseURL` is fixed at build time. A store's own asset host (`TenantConfig.assetsDomain`) is applied by
  `useMediaStreamBaseUrl` and `useMediaStreamImage`, which make `src` absolute before `$img()` or
  `NuxtImg`. The provider skips `baseURL` for an absolute `src`. `ImgWithFallback.vue` does the same for
  `media/<schema>/uploads/...` and `static/images/...`.
- `image.format` applies to `<NuxtPicture>` only. A `<NuxtImg>` with no `format` is served in the source's
  format, so pass one where it pays. Measure first: a flat PNG logo is smaller than its WebP or AVIF.

## Dates and narrow screens

- **Every date is written in the shop's time zone** (`SHOP_TIME_ZONE`), wherever the visitor is: `<ShopTime>`
  in a template, `useShopDate` in a script, `shopDay` for a calendar day. Without a zone the server and the
  browser write different days, and hydration fails.
  `test/unit/source-rules/dates-are-the-shops.spec.ts` refuses any other way.
- The page editor is the exception: it writes the staff member's own time and names the zone where they
  pick one.
- **What the page says of today comes from the server.** A page cached before midnight is opened after it, so
  the footer's year is `useShopYear`, kept in the payload, never `shopYear()` in a component.
- A page fits a 320 px phone. `test/browser/farAndNarrow.spec.ts` opens every page type in every design at
  that width. Add a new page to its lists.

## Styling basics

- Tailwind CSS 4 with the Nuxt UI v4 theme. `app/app.config.ts` customises the components; the store's
  theme overrides the tokens. Details are in `styling.md`.
- Paint with tokens, not named colours, so a part of the page in the other colour scheme reads.
- A flex or grid box around a text a store writes takes `min-w-0` (or `w-full` where a column aligns it),
  or a long word or link widens the page.
- Give a form's field no size, colour or height of its own.
- Write component texts in `<i18n lang="yaml">` blocks (`AGENTS.md`, "i18n").

## Components worth knowing

The folders of `app/components/` are named by domain. These carry a rule:

- `FormPicker` is the `USelectMenu` for one value of a short list. A `USelectMenu` is a button, so its label
  is its whole name: `FormPicker` names the field and the value (WCAG 2.5.3).
- Draw a flow's steps with `Steps`, never `UStepper`: Reka UI says the open step in English.
- `Product/Safety` (manufacturer, EU responsible person and warnings, EU 2023/988 art. 19) is one
  component for every design, shown only when the product has `productSafety`: below the description and
  always open, never in a tab or accordion. Its warnings are rich text, so it takes the product's `embeddedVideos`. Its labels are locked texts.
- Reviews are `Product/Reviews/*`, `Product/Rating` and `Product/Review.vue`, the write and edit sheet: a
  `UDrawer` below `sm`, a `UModal` above.
- The statement of where reviews come from (`Product/Reviews/Origin`) stands under the reviews heading once
  there is a review, and beside the stars of a product page without the reviews section (Directive
  2005/29/EC art. 7(6)). A new surface that shows a product's reviews needs it too. Its sentence and the
  "verified purchase" badge are locked texts.
- A store's answer to a review (`Product/Reviews/Answer`, Django's `docs/review-answers.md`) shows under
  the review and on the customer's own reviews, as plain text signed with the store's name. No answer draws
  nothing. The structured data has it as the review's `comment`.
- The review sheet's `notifyOnAnswer` box is the consent for the notice email: never ticked beforehand,
  text locked, and it shows what the review has until the shopper changes it. The sheet asks for the review
  anew each time it opens, and an edit sends only what the shopper changed. Sending unchanged words under
  another language would take the review off the page. An answer says nothing about whether the review is
  verified.
- A `Blog/Quiz` keeps the answers in memory and sends none, so it has no `<form>`. Microsoft Clarity stops
  recording such a page until the reader leaves it (`useRecordingHold`). Finishing it posts to
  `/api/blog/posts/<id>/quiz/complete`, for a signed-in customer of a store that gives points, and the
  points shown come from Django's answer alone.
- `ReadingBadge` stands beside the name of a commenter who shows theirs, one component for every
  design's card.
- `Blog/Level`, `Blog/SeriesPlace` and `Blog/SeriesNext` are one component each for every design, fed by
  `useBlogPostPage`'s `blogPostSeries`.
- `Loyalty/ReadingStreak` (one for every design) draws from the loyalty summary, nothing while `streak` is
  null. It asks before its badge shows beside the shopper's comments. A read is reported once a day:
  `useArticleRead` calls `onRead`, and `useBlogPostPage` passes it to `useReadingStreak` and the Meta Pixel.
- `Checkout/HostedPayment` is one component for every provider that takes payment on its own page, and
  every design. A new provider is a name in it.
- `Order/*` and `app/utils/orderStatus.ts` hold the order steps and status colours.
- The signed-in account frame is `Chrome/AccountShell.vue`. Its navigation is `useAccountNavigation`
  (webside uses `useAccountMenus`), and its figures come from one request,
  `server/api/user/account/summary.get.ts`.
- The cookie banner is `Chrome/CookieConsent.vue`, one for every design. Its preferences are
  `Cookie/Preferences.vue`: a bottom sheet on a phone, a modal from `sm`.
