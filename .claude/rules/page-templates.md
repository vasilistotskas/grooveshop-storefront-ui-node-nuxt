---
paths:
  - "app/components/Storefront/**"
  - "app/components/variants/*/Storefront/**"
  - "app/components/Chrome/**"
  - "app/components/variants/webside/Chrome/**"
  - "app/components/Page/**"
  - "app/components/PageSection/{OpenSlot,OpenSlotElements,AnchorMark,Stack,Renderer}.vue"
  - "app/pages/**"
  - "app/composables/useBuilderSections.ts"
  - "app/composables/useBuilderPage.ts"
  - "app/composables/usePageAnchor.ts"
  - "app/composables/usePageDrawing.ts"
  - "app/composables/usePageTrail.ts"
  - "app/utils/builderAnchor.ts"
  - "app/utils/componentRegistry.ts"
  - "shared/pageSections.ts"
  - "shared/utils/pageAnchor.ts"
  - "shared/utils/staticLayoutRoutes.ts"
  - "shared/utils/sectionGroups.ts"
  - "shared/utils/standardPage.ts"
  - "shared/utils/standardHeader.ts"
  - "shared/utils/standardFooter.ts"
  - "shared/utils/pageTrail.ts"
  - "shared/builder/trail.ts"
  - "app/components/ErrorScreen.vue"
  - "app/components/variants/*/ErrorScreen.vue"
  - "app/error.vue"
---

# Templates, anchors, header, footer and trail

Read this before you change how a page takes a store's sections: a template page, its working part, the
header, the footer or the breadcrumb. The cart, checkout, account and sign-in templates are in
`private-pages.md`.

## Anchors: a page's working part is a section

A template page has one section that does the page's work, its **anchor**. `STATIC_LAYOUT_ROUTES` and
`PAGE_ANCHORS` name it. Contact, feedback, withdrawal, the product list, a category, the search, the
product page, the blog pages, the offers, the gift cards, the loyalty programme, the store's texts, the
messages and the 404 have one.

- **The page always draws its anchor exactly once**, whatever the store saved. `withPageAnchor` keeps the
  first one the store placed, else adds one at the end. A page marked `anchorFirst` adds it at the start:
  product, blog post, text, message and 404 (`anchorOpensPage`, sent to Django as `templatesAnchorFirst`).
- So a page never built, saved before it had an anchor, unreadable, or saved by a newer build still works.
- **A feature every store must get goes inside an anchor**, or a section already on the page. A store
  that saved its page has a fixed list of sections and would miss a new default one.
- Contact, feedback and withdrawal share one body, `Storefront/TemplatePage.vue` (`pageType`). It draws the
  published sections in the design's frame (`resolveChrome('page_frame')`).
- Each design draws the anchor as `<anchor>@<schema>` in `app/utils/componentRegistry.ts`.
- The anchor reads the page's sections and its own place with `usePageAnchor()`: a hero above owns the h1,
  a band the opening hours. It has no settings and hydrates with the page. Its failure is the page's.
- An anchor on a page it does not belong to (only a broken document has one) takes only itself away. It
  sits in a boundary (`useIsPageAnchor`), and `usePageAnchor()`, `useListingPage()`, `useSearchPage()` and
  `useProductPage()` throw on it.
- A form asks for its place before it writes the head, so the page keeps its title.
- The anchor's block declares `anchorOf` (`app/blocks/contact_form.block.ts`).

### In the editor

- The anchor is a locked section: moved like any other, never hidden, copied or removed, and not in the
  library. A document saved without one is opened with it (`withBuilderAnchor`).
- A template nobody saved is in the switcher while its feature is on, the design has it and no store page
  took its name. It opens as the standard page, or empty where it has no anchor
  (`builderUnsavedPages`). Django creates it with the first save (`If-Match: 0`).
- The anchor and the template are saved before a publish, a schedule, a share link or a named version asks
  Django to check the draft (`completed`, `settle`).
- "Start again" in the page settings is `builderStandardPage`: the catalogue's `templateDefaults`.
- `builderPageSettingsHold` decides what the page settings hold, for the panel and for its button in the
  outline. So a page with no search-engine copy still has the button, named after what is behind it.
- `template-cases.json` holds the cases of the anchor rules, shared with Django.

### A new page body

`test/unit/source-rules/page-bodies-and-templates.spec.ts` lists every page body with the templates it
draws, or as one still waiting for its template. A new body does not compile without its line, and the
number that waits only goes down.

## The product page (`product`, anchor `product_main`)

One body for every design, `Storefront/ProductDetail.vue`, loads the product, answers 404, 503 and the
redirect, and writes the head and the structured data.

- It reads the store's sections beside the product, never with its id, so one cached answer serves every
  product. Its sections load nothing: they take the product from `useProductPage()`.
- `product_main` draws the whole buy box (`Storefront/Product/Main.vue`, webside's in its
  `ProductDetail.vue`). Name, pictures, price with prior price and VAT, stock, variants, quantity, buy,
  description, specifications, safety and legal guarantee are neither settings nor parts. No document can
  lose them.
- The anchor has one open slot, `extras`, under the promises. It has its own boundary
  (`PageSection/OpenSlotElements.vue`), so a fault in a badge does not take the product with it, and its own
  `Suspense` (`PageSection/OpenSlot.vue`), so a script that never arrives leaves the page live.
- A section under an anchor is placed `below-content` (`sectionPlacement`), so a hero there does not
  fetch its picture ahead of the product's.
- `product_reviews` and `product_suggestions` are optional, on this page only, and name no store feature, so
  a store that turns one on later finds it on the page it saved.
- A page never saved or unreadable is the design's own (`Storefront/Product/StandardPage.vue`), drawn
  without the section machinery. Only a saved page loads that (`Storefront/SavedPage.vue`).
- `standardPageTypes` names the same sections in the same order for the editor and the catalogue.
  `ProductTemplate.spec.ts` holds both to the same markup.
- The page says about reviews only what it shows (`reviewsShown`). Without the reviews section the
  structured data has none, and the stars link nowhere and carry the sentence on how reviews are checked.
- **A part added to this page goes into the design's anchor file**, which already carries the page body,
  the standard page and the other two sections. As files of their own they cost every product page many more
  requests.

## Pages that list products

Templates `products` and `products-category` have the anchor `product_listing`, and `search` has
`search_results`.

- Each design's page file (`Storefront/ProductsIndex.vue`, `ProductsCategory.vue`, `SearchPage.vue`) loads
  data, head and sections side by side and draws through `Storefront/AnchoredPage.vue`: the trail and the
  anchor for a page no store saved, `Storefront/SavedPage.vue` for a saved one.
- The anchors (`ProductListing.vue`, `Search.vue`) ask for no page data. They read `useListingPage()`,
  `useListingScope()` and `useSearchPage()`.
- The product list and the search give their h1 to a hero above. A category's h1 is its name, always.
- The search page has no search-engine copy (`answersSearch`). Its preview searches a word of the newest
  product (`builderPreviewWord`).
- `ListingTemplates.spec.ts` holds a saved page to the markup of one never saved, and
  `test/browser/listingPages.spec.ts` holds products, filters and the way back on every saved page.

## Blog pages

`blog` and `blog-category` have the anchor `blog_listing`. `blog-categories`, `blog-author` and
`blog-post` have `blog_category_list`, `blog_author` and `article`.

- Each page keeps its data, texts and markup in one file per design and draws its anchor itself, in the
  default slot of `Storefront/AnchoredPage.vue`. `providePageDrawing` hands it to the section that stands
  for it on a saved page, so the block needs no component of its own in any design.
- A blog post draws the article among its own markup, with the store's sections above and below
  (`useSectionsAroundAnchor`, `PageSection/Stack.vue`). `PageSection/AnchorMark.vue` marks it on the editor's
  canvas.
- `blog-post-middle` is a template of its own, inside the article's text. Until saved, the switcher lists it
  while the blog is on, and it opens empty.
- `BlogTemplates.spec.ts` and `test/browser/blogPages.spec.ts` hold these.

## Offers, gift cards, loyalty and the store's texts

`offers`, `gift-cards`, `loyalty-program` and `content-page` (drawn by `Storefront/Legal.vue` and
`Info.vue`) work the same way.

**What the law or a payment needs together is one anchor with no setting**, so no edit can split or hide
it. `gift_card_purchase` holds the amount, terms, right of withdrawal and pay button. `content_text` holds
the title, text and date of change. Never give either a setting that hides something.

## Two templates with no address

`message` and `not-found` are shown by the editor at a preview address (`STATIC_LAYOUT_ROUTES`' `preview`,
`builderDocumentOutlet`). They are in no sitemap, cache or purge, and have no search-engine copy.

- `message` covers the pages a mail or a payment opens (`Storefront/MessagePage.vue`, which each page file
  renders with its `message`). The body knows nothing of sections.
  - Its anchor always leads the page (`anchorLeads`, `withLeadingAnchor`), so confirming or unsubscribing is
    never further down.
  - The page takes only the sections `accepts` lists (`layoutAccepts`, the catalogue's `templateAccepts`),
    because its address holds a key. None loads another site, asks for something or sells. A video stays a
    link.
- `not-found` is each design's `ErrorScreen.vue`, for a 404 alone. Other errors read nothing of the store.
  - The browser does not wait for the sections (`hold: false`). The server does, within the limit of any
    read. The status stays 404.
  - With sections, the error page brings the app's `UToaster`, since `error.vue` renders outside it.

`InfoTemplates.spec.ts` and `test/browser/infoPages.spec.ts` hold them all.

## Templates every record of a kind draws

The product, category, blog post, blog category, author and text templates (`STATIC_LAYOUT_ROUTES`'
`record`) have one h1, the record's.

- The page says so (`provideRecordHeading`, or `providePageAnchor` with an anchor), and a hero there draws its
  heading as an h2 (`useHeroHeading`). Messages and the 404 do the same.
- On any other page the first hero with a heading has the h1 and the later ones an h2
  (`headingSection`). The section shells hand their sections over with `provideHeadingSections`.
- Such a template has no address. The editor and a share link draw it on the store's newest record
  (`useBuilderPreviewRecord(kind)`), a link to another record keeps the template open on that one, and its
  page settings leave out the search-engine copy, which is the record's.

## The h1 and description of any other page

A page without a record has one h1 and a description of its own.

1. What the store wrote: `seoDescription` in the page settings, or the content page's own on the four
   legal routes.
2. Else the page's own words (`useSeoMeta` in the body, the anchor or the section).
3. Else the running text of its sections (`sectionsText`, registered at `low` by `useBuilderPage`).

- The store's general description is for the home page alone. Another page that sends it repeats it.
- A custom page whose sections draw no h1 gets a hidden one: its title, first heading or the store's name.
- A section type that draws an h1 goes in `HEADING_SECTION_TYPES` (`shared/pageSections.ts`).
- `test/browser/pageDescriptions.spec.ts` reads both from the production build in every design.

## Header and footer

`group:header` and `group:footer` are section groups with a working part
(`shared/utils/sectionGroups.ts`). `Chrome/SectionGroup.vue` draws the store's sections above and below
(`free_section` only) and the part itself, `header_menu` or `footer_menu`, once, in the store's design.

- No document, an empty or unreadable one, or one from a newer build gives the design's standard part.
- The standard links are one table for pages and editor (`shared/utils/standardHeader.ts`,
  `standardFooter.ts`, `useStandardHeader`, `useStandardFooter`, `app/utils/builderStandardGroups.ts`).

### What is always there, with no setting

| Where | What |
|---|---|
| Header | Logo, menu, search, cart and account, each where the store has the feature. Webside also the language and colour mode. Ekfyseosfyteias also both and the call button |
| Footer | The seller's identity (N. 4919/2022 art. 22), phone and email (Directive 2000/31/EC art. 5(1)(c)), the withdrawal link (Directive 2011/83/EU art. 11a), terms, privacy and cookie policy, cookie settings (GDPR art. 7(3)) and ekfyseosfyteias's EU funding banner |

- A footer menu that leaves out a legal page gets it back (`unlinkedFooterPages`). A link whose label shows
  no word in the page's language is no link (`hasVisibleWord`), in every menu and in the content page list.
- The strip above the header belongs to the layout, is in no document and comes first after the skip link.
- `test/nuxt/components/Chrome/SectionGroup.spec.ts` holds these with everything else left out. Add a new
  design's header and footer there.

### What a store may change

- What it may leave out is a `hide…` setting of the part, absent while it shows. `scrollsAway` lets a header
  go up with the page (`data-scrolls-away`, read by `main.css`).
- Each design takes them as props, and the block's `editor.designSettings` lists the ones it draws
  (`block-design-settings.spec.ts`).
- The language and colour mode that the header leaves out are in the default footer, whatever its settings
  say: a desktop has no other place for them.
- The notice bar is the store's `ANNOUNCEMENT_BAR` setting, inside each design's header.
- The phone menu is `group:mobile`, with no working part. Empty, a phone lists the header's links beside
  what the design's panel always holds, except webside, whose phone menu has links of its own
  (`phoneMenuFollowsHeader`).
- The footer column with `showsMerchantIdentity` has the legal details under its links, in every design. In
  the default one only among its first two columns.

### Sections of a group

- They travel with the menus (`headerAbove`, `footerBelow` and so on, from `/api/builder/navigation`). Only a
  store that has some gets the keys, reads and script. A read only they need that fails leaves them out,
  never the menus.
- Each group is its own page to what it holds (`providePageSections`): a button over the header opens a
  window under it, never one of the page or footer.
- They are off every address that holds a secret (`isPrivateUrl`), off a page with `groupSections: false`
  (a message whose address holds none), and off every error page but the 404 (`SectionGroup`'s `alone`). The
  checkout and sign-in have their own headers and neither group.
- In the editor a store finds each group as it stands though it never saved it (`builderUnsavedGroups`),
  in its pages' words and every language (`standardGroupWords`). Django creates it with the first change.
  A section added there changes nothing else a visitor sees (`Chrome/FirstSave.spec.ts`).
- A section over the header is the first thing on the page: its pictures load at once (`above-header`,
  `usePictureLoading`), without the page hero's LCP hints.
- `test/browser/header.spec.ts` and `footer.spec.ts` hold both regions in every design.

## The page trail

A page's breadcrumb has one place, `PageTrail` (`Page/Trail.vue`, with the room it takes as its class). A
page body draws its breadcrumb inside one, in every design.

- `useBuilderSections` says where the store put it (`usePageTrail`): at the top of a page that says nothing,
  nowhere with the page setting `hideTrail`, or in the section that shows the `page_trail` element, which
  draws the same breadcrumb.
- A page the store made has a trail only there: home, then the page (`useCustomPage`).
- The server picks one section per page (`withPlacedTrail`, `shared/builder/trail.ts`): never one in a
  window, tab, slide or anything else that hides it, nor in a document with no trail of its own, such as
  the band inside an article or a header. It draws nothing there, the trail stays at the top, and the
  editor's preview says so.
- A body whose breadcrumb is inside its anchor's own drawing (webside's search, the default loyalty
  programme, ekfyseosfyteias's blog) also says what draws it as it is set up (`trail.crumbs`), because a
  section above the anchor is drawn first on the server.
- The structured data is the page's own and stays whatever the store chose.
- `pageHasTrail` names the pages without one, for the editor's switch. `test/browser/pageTrail.spec.ts`
  holds it for every page of every design: a new page is covered by its route alone.
