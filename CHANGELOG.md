## [3.456.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.456.2...v3.456.3) (2027-01-02)

### Bug Fixes

* **chrome:** the footer keeps the year that the server wrote ([#1032](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1032)) ([4d2df31](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4d2df31fc8cf334df08e4ee4ad3545b403cd9b29)), closes [#1031](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1031)

## [3.456.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.456.1...v3.456.2) (2026-12-31)

### Bug Fixes

* **app:** a field that has left the page is not kept because somebody typed in it ([#1029](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1029)) ([144f6a6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/144f6a626108fd6faae1766d157cf8cbfefd6fb0)), closes [#1027](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1027)

## [3.456.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.456.0...v3.456.1) (2026-12-31)

### Bug Fixes

* **cache:** a pod lets go of a Redis that went silent ([#1025](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1025)) ([ecd53b0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ecd53b0d3c581d9cf235f74a234d7dc3e8276409)), closes [#1023](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1023) [redis/ioredis#2148](https://github.com/redis/ioredis/issues/2148)
* **logging:** a failed cache read no longer turns a good answer into a 500 in the log ([#1028](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1028)) ([f943e9a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f943e9a491af2d232f4ffd758c2e66694734b701)), closes [#1026](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1026)

# [3.456.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.455.3...v3.456.0) (2026-12-30)

### Features

* **account:** order and stock notices on a customer's own device ([#1018](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1018)) ([73c51b4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/73c51b4ba8bc85868feb072a2c871f48f318264c)), closes [vasilistotskas/grooveshop-django-api#1090](https://github.com/vasilistotskas/grooveshop-django-api/issues/1090), references [vasilistotskas/grooveshop-django-api#1536](https://github.com/vasilistotskas/grooveshop-django-api/issues/1536)

## [3.455.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.455.2...v3.455.3) (2026-12-30)

### Bug Fixes

* **a11y:** read and reach webside's account and order confirmation ([#1021](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1021)) ([682dce1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/682dce1e6b4f22badc87b177907e636a4a361933)), closes [#1019](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1019)

## [3.455.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.455.1...v3.455.2) (2026-12-30)

### Bug Fixes

* **builder:** the editor's top bar fits a laptop and a tablet ([#1020](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1020)) ([0df368f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0df368fca3bea44aee3032beb9463e77cb3be283)), closes [#1016](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1016)
* **header:** the language button follows a language change made elsewhere ([#1015](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1015)) ([369b874](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/369b8743b659d2c10dd6531fd68352476f66a9da)), closes [#1014](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1014)

## [3.455.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.455.0...v3.455.1) (2026-12-30)

### Bug Fixes

* **builder:** a double click in the preview opens the text it was made on ([#1017](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1017)) ([cfd4a49](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cfd4a49ba96d5a42015d6a8808038b05dc8ea0a5))

# [3.455.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.454.0...v3.455.0) (2026-12-30)

### Features

* **builder:** the assistant builds a page from a design ([#1007](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1007)) ([b7abdc2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b7abdc28a9f5180461082d2a656bb98a380ce2ca)), closes [#604](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/604), references [vasilistotskas/grooveshop-agent-gateway#273](https://github.com/vasilistotskas/grooveshop-agent-gateway/issues/273)

# [3.454.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.453.1...v3.454.0) (2026-12-30)

### Features

* **loyalty:** a daily reading streak, and a badge beside a reader's comments ([#1013](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1013)) ([963446d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/963446d7eeacbc63937965278ec9f9735be2bc01)), closes [vasilistotskas/grooveshop-django-api#1091](https://github.com/vasilistotskas/grooveshop-django-api/issues/1091)

## [3.453.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.453.0...v3.453.1) (2026-12-30)

### Bug Fixes

* **faq:** the contact button takes everything a merchant sets of it ([#1012](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1012)) ([6f92f6f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6f92f6f7e90d32cf0ce93d1fbef934d22348baeb)), closes [#1010](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1010)

# [3.453.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.452.0...v3.453.0) (2026-12-30)

### Features

* **builder:** type over every text where it stands, menus included ([#1008](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1008)) ([c50f249](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c50f2499e316709317284e5e32ec4257e9bfcb68)), closes [#760](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/760), references [#595](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/595)

# [3.452.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.451.0...v3.452.0) (2026-12-30)

### Features

* **builder:** the editor says when an AI app writes to the page ([#1009](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1009)) ([0d1479c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0d1479c8b1916afb43fd552684c03617c8b5c10d)), closes [vasilistotskas/grooveshop-django-api#1102](https://github.com/vasilistotskas/grooveshop-django-api/issues/1102)

# [3.451.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.450.3...v3.451.0) (2026-12-30)

### Features

* **builder:** type over a text where it stands on the page ([#1005](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1005)) ([a1b5219](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a1b52198ff136f8d8b2cc99fc7eb9fb42b0b117d)), closes [#595](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/595), references [#760](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/760)

## [3.450.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.450.2...v3.450.3) (2026-12-29)

### Bug Fixes

* **auth:** a tab that missed the end of a sign-out says so and offers a reload ([#1004](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1004)) ([b25f144](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b25f144ff6f79032c6bcf06fd03b10c611597c26)), closes [#1003](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1003), references [#1000](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1000)

## [3.450.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.450.1...v3.450.2) (2026-12-28)

### Bug Fixes

* **auth:** another account in the tab loads the page anew, and a sign-out drops what the tab keeps ([#1000](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1000)) ([620f913](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/620f91396e20c74c45332cc5278e0265054bf11e)), closes [#999](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/999)

## [3.450.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.450.0...v3.450.1) (2026-12-28)

### Bug Fixes

* **b2b:** wholesale prices that arrive late no longer show to the next shopper ([#998](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/998)) ([469e49d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/469e49dd7496ad68065aef1f30d059c8fd33a357)), closes [#997](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/997)

# [3.450.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.449.0...v3.450.0) (2026-12-27)

### Features

* **builder:** tables in a Text section, with a button to add and edit them ([#996](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/996)) ([8875d5b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8875d5bb4c263f7f3061ea8511420aaa7c88ecda)), closes [#989](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/989)

# [3.449.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.448.4...v3.449.0) (2026-12-27)

### Features

* **promotions:** an offer on a product's page says its price and the earlier one ([#986](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/986)) ([3ca15f2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3ca15f2904f03f0a5f0b5b210bf7101bd6e1e59f)), closes [vasilistotskas/grooveshop-django-api#1366](https://github.com/vasilistotskas/grooveshop-django-api/issues/1366), references [django#1469](https://github.com/django/issues/1469) [grooveshop-django-api#1469](https://github.com/grooveshop-django-api/issues/1469) [#995](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/995) [vasilistotskas/grooveshop-docs#361](https://github.com/vasilistotskas/grooveshop-docs/issues/361)

## [3.448.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.448.3...v3.448.4) (2026-12-27)

### Bug Fixes

* **auth:** a sign-in ends only when it has ended, and a refused or unread answer never loses an order or a withdrawal ([#995](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/995)) ([3cec3d6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3cec3d64199b6a7cabdf91b15131d4be6b23b40d)), closes [#992](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/992)

## [3.448.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.448.2...v3.448.3) (2026-12-27)

### Bug Fixes

* **checkout:** a refused order says why in view, the first wrong field takes the focus, and a store that delivers nowhere says so ([#993](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/993)) ([3062120](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3062120a73a456635f6697935a09147d1f51fbcb)), closes [#988](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/988) [#994](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/994), references [#994](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/994)

## [3.448.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.448.1...v3.448.2) (2026-12-27)

### Bug Fixes

* **checkout:** the keyboard's place in the online payment view, the page editor's bar on a phone, and small finds ([#979](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/979)) ([599b4b1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/599b4b16b7481e7ccf976e94317eabc70a4e54a8)), closes [#947](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/947) [#950](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/950), references [#947](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/947) [#950](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/950) [#990](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/990) [vasilistotskas/grooveshop-docs#352](https://github.com/vasilistotskas/grooveshop-docs/issues/352)

## [3.448.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.448.0...v3.448.1) (2026-12-27)

### Bug Fixes

* **cart:** the cart judges each line as the checkout does, and the checkout opens only for a cart it takes ([#984](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/984)) ([a684dcd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a684dcd1f119046236adfc26ef1728047c51c265)), closes [vasilistotskas/grooveshop-django-api#1472](https://github.com/vasilistotskas/grooveshop-django-api/issues/1472), references [vasilistotskas/grooveshop-django-api#1472](https://github.com/vasilistotskas/grooveshop-django-api/issues/1472) [vasilistotskas/grooveshop-django-api#1483](https://github.com/vasilistotskas/grooveshop-django-api/issues/1483) [vasilistotskas/grooveshop-docs#357](https://github.com/vasilistotskas/grooveshop-docs/issues/357) [#983](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/983)

# [3.448.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.447.0...v3.448.0) (2026-12-27)

### Features

* **builder:** webside's own content blocks go, and a page the store made can draw a trail ([#983](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/983)) ([d19ef32](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d19ef32a21a14b145488dd7e03ff41fa22b97cb7)), references [#600](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/600) [#974](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/974)

# [3.447.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.446.2...v3.447.0) (2026-12-27)

### Features

* **builder:** the checkout and the order confirmation are templates of the page builder ([#978](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/978)) ([bc68d81](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bc68d81605f98fcb2c18562936cfe225c8971f4b)), closes [#813](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/813), references [#809](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/809) [#814](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/814)

## [3.446.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.446.1...v3.446.2) (2026-12-27)

### Bug Fixes

* **ui:** a field with a hidden label lines up with its button, and the last good sitemap outlives its successor ([#985](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/985)) ([893c1df](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/893c1df543323caa3f5a9e66845a605a77c20ccb)), closes [#972](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/972) [#981](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/981), references [#972](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/972) [#981](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/981)

## [3.446.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.446.0...v3.446.1) (2026-12-27)

### Bug Fixes

* **orders:** the order's pages show the parcel that travels, in every design ([#982](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/982)) ([a94f6c7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a94f6c7d458c75e13ff995238bcac673328dab9f)), closes [#977](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/977), references [vasilistotskas/grooveshop-django-api#1473](https://github.com/vasilistotskas/grooveshop-django-api/issues/1473) [#1479](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1479) [#1473](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1473)

# [3.446.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.445.1...v3.446.0) (2026-12-27)

### Features

* **seo:** a post's languages come from the list, and a sitemap too large for one file is known before it matters ([#980](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/980)) ([371b146](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/371b146df919fba26caf52ca03c3668f8f536c6a)), closes [#967](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/967) [vasilistotskas/grooveshop-django-api#1462](https://github.com/vasilistotskas/grooveshop-django-api/issues/1462)

## [3.445.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.445.0...v3.445.1) (2026-12-27)

### Bug Fixes

* **app:** a script that is lost never wipes what somebody typed ([#975](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/975)) ([e96c148](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e96c1484ffd680beec1e0944678261ade1d25bcc)), closes [#969](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/969)

# [3.445.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.444.0...v3.445.0) (2026-12-27)

### Features

* **cart:** the shopper is told when the cart is full, what a sign-in left out and what is no longer sold ([#976](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/976)) ([a14bc91](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a14bc915bd5e0d35d14d97df44ad32990277342b)), closes [#963](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/963)

# [3.444.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.443.0...v3.444.0) (2026-12-27)

### Features

* **builder:** the sign-in and sign-up pages are templates of the page builder ([#973](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/973)) ([2cf1935](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2cf19351c7f2e8815293ca7e5cdc0ba7cc58d7d4)), closes [#815](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/815)

# [3.443.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.442.0...v3.443.0) (2026-12-27)

### Features

* **builder:** a hero with the whole picture beside its copy, a narrow text column, one brand page for every design ([#974](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/974)) ([0ed435e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0ed435e2addaefc18f775e6cd8cdf87cbe170a51)), references [#600](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/600)

# [3.442.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.441.2...v3.442.0) (2026-12-27)

### Features

* **builder:** checked upgrades, one shape and size for form fields, share links as documents of their own ([#971](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/971)) ([244f4cc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/244f4cc3e6d73b3a398948c3e38a5801521e84b6)), closes [#944](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/944) [#949](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/949) [#925](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/925) [#935](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/935) [#970](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/970)

## [3.441.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.441.1...v3.441.2) (2026-12-27)

### Bug Fixes

* **seo:** the sitemap holds every record in every language it is written in, and small finds ([#966](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/966)) ([26b2d73](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/26b2d7300e7336cbdfd04d1068212a22df327b42)), closes [#918](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/918) [#919](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/919) [#957](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/957)

## [3.441.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.441.0...v3.441.1) (2026-12-27)

### Bug Fixes

* **auth:** a signed-in shopper who presses the account link early reaches their account ([#968](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/968)) ([d5b7a45](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d5b7a45a4c9e858e2fc87dff048c0028d49f5770)), closes [#965](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/965)

# [3.441.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.440.1...v3.441.0) (2026-12-27)

### Features

* **builder:** the account's pages are templates of the page builder ([#964](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/964)) ([ba8a13f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ba8a13fcc37bc7a9be1ea53f4ddd8e061be1c6f7))

## [3.440.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.440.0...v3.440.1) (2026-12-27)

### Bug Fixes

* **product:** the delivery cost keeps its place, forms send what was typed, and small finds ([#956](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/956)) ([cd97aaa](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cd97aaa90ecd295d3cf95bc7d3da066464e11212))

# [3.440.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.439.0...v3.440.0) (2026-12-26)

### Features

* **builder:** the cart is a template of the page builder ([#959](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/959)) ([f396b71](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f396b711877a8dbdc78b78c59cbcc222c50aa3a4))

# [3.439.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.438.1...v3.439.0) (2026-12-26)

### Features

* **builder:** forms by the footer, the soft tint's contrast, publishing and long labels ([#960](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/960)) ([ca40c61](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ca40c6158f3ee440b17f3c4f23975edf03fcfad9))

## [3.438.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.438.0...v3.438.1) (2026-12-26)

### Bug Fixes

* **account:** a saved address keeps no old region and its floor can be emptied again ([#961](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/961)) ([168d408](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/168d408dbc724f5dccae1b9d3bb6105d3f3a91d3))

# [3.438.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.437.0...v3.438.0) (2026-12-26)

### Features

* **builder:** preview the private pages on sample data, with no visitor behind them ([#954](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/954)) ([d28283c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d28283ca2fc4bbb47caa938a655ddfbe461247fd)), closes [#809](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/809)

# [3.437.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.436.1...v3.437.0) (2026-12-26)

### Features

* **builder:** a store hides or moves the trail over a page ([#955](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/955)) ([f31a7c0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f31a7c06cad91d29b2c5bb9aecb8aee696c410ff)), closes [#938](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/938)

## [3.436.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.436.0...v3.436.1) (2026-12-26)

### Bug Fixes

* **builder:** a window on the preview closes with its own button ([#958](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/958)) ([af07b72](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/af07b7268b274fa2f128786dba577b127f8058eb))

# [3.436.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.435.0...v3.436.0) (2026-12-26)

### Features

* **builder:** the header in the page editor, with the store's own sections around it ([#951](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/951)) ([2238bad](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2238bad4d411d5aca028a12ed701408fea16e0b4)), references [#938](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/938)

# [3.435.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.434.0...v3.435.0) (2026-12-26)

### Features

* **builder:** a store makes its own forms ([#948](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/948)) ([c60e2b1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c60e2b1c385c434133d52f80979362d1459bf527)), closes [#897](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/897)

# [3.434.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.433.0...v3.434.0) (2026-12-26)

### Features

* **builder:** the footer in the page editor, with the store's own sections around it ([#942](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/942)) ([5147472](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5147472c90308af5c5639f33498e153364ebcc3f)), references [#938](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/938)

# [3.433.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.432.0...v3.433.0) (2026-12-26)

### Features

* **builder:** blog posts, the store's menu, contents, search and language as elements ([#937](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/937)) ([d1d432d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d1d432d8493575dc445ab3f5aabf7a74504c07f7))

# [3.432.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.431.0...v3.432.0) (2026-12-26)

### Features

* **builder:** what a page can take is found by a word ([#946](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/946)) ([c344eef](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c344eefbe69c6d29d6674b5df1ad0434112e1638))

# [3.431.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.430.0...v3.431.0) (2026-12-26)

### Features

* **checkout:** unit price in the checkout offer, the newsletter choice by purchases, and small finds ([#945](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/945)) ([a521663](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a521663299ed44f9702227526f4a859b87871c95))

# [3.430.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.429.0...v3.430.0) (2026-12-26)

### Features

* **builder:** windows and menus opened from a page ([#936](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/936)) ([1752d6d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1752d6d10021aa788d5cdcfa38a94f8622b43327))

# [3.429.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.428.1...v3.429.0) (2026-12-26)

### Features

* **builder:** text beside elements, an icon with text and price plans in a free section ([#934](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/934)) ([326e5ba](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/326e5baf264313ace48fc27764234a4fdf14eaa0)), closes [#895](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/895)

## [3.428.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.428.0...v3.428.1) (2026-12-26)

### Bug Fixes

* **analytics:** a sign-up is counted once the account exists ([#933](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/933)) ([e7fc46f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e7fc46f52c5cdd74eb4ca504d2a814a19c5946b2)), closes [#880](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/880)

# [3.428.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.427.0...v3.428.0) (2026-12-26)

### Features

* **builder:** a carousel, tables, charts and more in a free section ([#926](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/926)) ([dd6d09b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/dd6d09bd35b2bd5465f869c7483ca15a6ac62793)), closes [#893](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/893)

# [3.427.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.426.0...v3.427.0) (2026-12-26)

### Features

* **builder:** every icon of the set can be chosen ([#932](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/932)) ([0a5f675](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0a5f6754de68db9f41b3646a3f5c4ec229a6c1e5)), closes [#899](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/899)

# [3.426.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.425.1...v3.426.0) (2026-12-26)

### Features

* **product:** the price per kilogram, litre and so on beside every price ([#928](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/928)) ([2ad6005](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2ad60052f9c7dc48d1cf28143fb8d0bbc5e307d5)), references [vasilistotskas/grooveshop-django-api#1360](https://github.com/vasilistotskas/grooveshop-django-api/issues/1360)

## [3.425.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.425.0...v3.425.1) (2026-12-26)

### Bug Fixes

* a redirect is followed after a click, and readable links on a warm band ([#929](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/929)) ([3e5757f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3e5757fd092349ac0f4ae5221a242f5d770946c1)), closes [#910](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/910) [#878](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/878) [#915](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/915)

# [3.425.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.424.0...v3.425.0) (2026-12-26)

### Features

* **builder:** tabs, questions and answers, steps and a timeline as elements ([#924](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/924)) ([f8fc885](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f8fc885da0eaf3b36681b2c7a3bbeb2c1fccdb7e)), closes [#927](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/927), references [#893](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/893)

# [3.424.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.423.2...v3.424.0) (2026-12-26)

### Bug Fixes

* the accessibility choices reach the checkout and the sign-in, and a shared preview draws its menu once ([#923](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/923)) ([8053e7c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8053e7cdd91ef2dff8fc72897b2530eecab797c9))

### Features

* **builder:** a free section holds any simple element, with every setting ([#904](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/904)) ([8f1fed6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8f1fed6719099fcb69bc4fbdd933c98ce8ed475b))

## [3.423.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.423.1...v3.423.2) (2026-12-26)

### Bug Fixes

* **seo:** robots.txt never closes a store whose lookup failed, and small finds in the page editor and the picture viewer ([#916](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/916)) ([7b1af47](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7b1af474e3167ed553e65acd640833c254fbd1e8))

## [3.423.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.423.0...v3.423.1) (2026-12-25)

### Bug Fixes

* **deps:** Vue, the maps and the logs on their latest versions, and Facebook sign-in on a version Meta still serves ([#913](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/913)) ([091d3c8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/091d3c80bfaac15294cb4f72621b972cbc2f15b7))

# [3.423.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.422.1...v3.423.0) (2026-12-25)

### Features

* **builder:** a store's own grounds for its muted and ink bands ([#909](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/909)) ([f67bb82](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f67bb8242c770b6101d2016da6995c5127993a48)), closes [#601](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/601)
* **builder:** pages nest eight levels, and the catalogue writes what repeats once ([#903](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/903)) ([d8c0091](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d8c009180cdb66fe1ae4175bd55fb53366886605))

## [3.422.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.422.0...v3.422.1) (2026-12-25)

### Bug Fixes

* **a11y:** make the account, offers and store texts readable and every picker say its value ([#900](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/900)) ([5789d57](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5789d57628a36e7bfe17c1d73c61548798626fb9))
* **seo:** every video and every page has a description of its own ([#908](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/908)) ([d3bb44a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d3bb44a26a4244cee6a3670bc4547778c621cfca))
* **session:** keep a late answer from undoing a sign-in or a sign-out ([#877](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/877)) ([7758c82](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7758c82dc36ab7dcb1fdc8b58eab6d573b840b6d))

# [3.422.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.421.1...v3.422.0) (2026-12-25)

### Features

* **auth:** the sign-in page says what to do next ([#876](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/876)) ([d11b4f4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d11b4f4eee7617c9a657ed7c185bea0dccd7c032))

## [3.421.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.421.0...v3.421.1) (2026-12-25)

### Bug Fixes

* a link inside the store to a page that is gone shows the store's 404 ([#879](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/879)) ([7adef3a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7adef3a4d79f6b9452145a930877954341174b97))

# [3.421.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.420.0...v3.421.0) (2026-12-25)

### Features

* **builder:** the offers, gift cards, loyalty, texts, messages and 404 pages as templates ([#875](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/875)) ([a462268](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a46226812c6f5669af3d961fd04c89f042a74e6c)), references [#853](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/853)

# [3.420.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.419.0...v3.420.0) (2026-12-25)

### Features

* **reviews:** show the store's answer under a review ([#862](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/862)) ([a83231b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a83231b82a29dc08a3c20e1aee6dd963fe7f03d0))

# [3.419.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.418.1...v3.419.0) (2026-12-25)

### Features

* **builder:** start a new page from a ready design ([#869](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/869)) ([52ef112](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/52ef1125b6ba1981c688d396f2957fc8ecc64d38))

## [3.418.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.418.0...v3.418.1) (2026-12-25)

### Bug Fixes

* **a11y:** list controls have a name that holds their words, and a 24px target ([#871](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/871)) ([82c639d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/82c639db520b08af679accda5cdf86d9f0e89e6b)), references [#853](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/853)
* **dates:** every date in the shop's time zone, and every page whole on a 320 px phone ([#868](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/868)) ([8dfa685](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8dfa6853ad109875f271c0cd835e26cc94c6cd61))

# [3.418.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.417.0...v3.418.0) (2026-12-25)

### Bug Fixes

* **webside:** the related posts of a blog post keep to a narrow window ([#873](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/873)) ([b3be973](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b3be973f44d0556d153290f0c7a20b0b5d6e89bf))

### Features

* **builder:** the blog pages as templates ([#864](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/864)) ([f40f4a2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f40f4a200cf98d3dde0f176efa4a6744a174a0e0)), references [#853](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/853)

# [3.417.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.416.0...v3.417.0) (2026-12-25)

### Features

* **builder:** cards that hold more, and a picture shown whole beside its text ([#861](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/861)) ([d2cac91](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d2cac917d0c10030a828b66caa73cb22da904d8d))

# [3.416.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.415.2...v3.416.0) (2026-12-25)

### Features

* **builder:** the product list, category and search pages as templates ([#856](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/856)) ([fa6641c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fa6641c4fd7e1bd839934281b80ffc8b735af02e)), references [#853](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/853)

## [3.415.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.415.1...v3.415.2) (2026-12-25)

### Bug Fixes

* **promotion:** an offer says it cannot be combined on the same product, and free shipping and gifts do not say it ([#859](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/859)) ([fd95dd9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fd95dd95122809e2ab5d4ab95dd962a9b92f6c4c))
* **reviews:** each review opens for editing with its own stars and words ([#865](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/865)) ([0f09bf1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0f09bf19a143fa7ba4e144f8c9aeeb913901982b))

## [3.415.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.415.0...v3.415.1) (2026-12-25)

### Bug Fixes

* **listing:** a list shows the page its address names, however fast you go back ([#860](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/860)) ([f40b60d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f40b60d5080d6a9dbfe70e09dcc2e04513785884))

# [3.415.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.414.3...v3.415.0) (2026-12-25)

### Features

* **builder:** a button can add to cart, save to favourites or copy an offer's code ([#854](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/854)) ([5df0a7c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5df0a7c1c47759f7b759312e741f19cdf8fdabfd))

## [3.414.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.414.2...v3.414.3) (2026-12-25)

### Bug Fixes

* **webside:** info alerts read in light mode ([#855](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/855)) ([87f7dae](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/87f7dae2c1f8d9db22c8b1babef46e8c741d5de9))

## [3.414.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.414.1...v3.414.2) (2026-12-25)

### Bug Fixes

* **product:** a wholesale customer sees the price their cart charges, and the discounted rail only products on offer ([#852](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/852)) ([13abbd9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/13abbd939ecc8026157c46409ab4648b8e3f9540))

## [3.414.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.414.0...v3.414.1) (2026-12-25)

### Bug Fixes

* **theme:** readable text on any button colour, one tab stop per linked badge ([#848](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/848)) ([81ff2de](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/81ff2deef3494d2b6e6bb4da27b10cda69036332))

# [3.414.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.413.0...v3.414.0) (2026-12-25)

### Features

* **builder:** the product page as a template ([#850](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/850)) ([d7ec025](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d7ec0259a2d15c24a5d35c6e804fe4f6d3ac4c71))

# [3.413.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.412.6...v3.413.0) (2026-12-25)

### Features

* **checkout:** one product the order summary offers to add, at its offer price ([#843](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/843)) ([62aa70b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/62aa70bff515cf8a7fcf43f1285479500dcbaf8e))

## [3.412.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.412.5...v3.412.6) (2026-12-25)

### Bug Fixes

* **builder:** a hero on a blog post leaves the page its one h1 ([#849](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/849)) ([bab0c12](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bab0c121cdf13063554a514b9623abcda4cfdfa1))

## [3.412.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.412.4...v3.412.5) (2026-12-25)

### Bug Fixes

* **gift-cards:** the purchase of a gift card shows terms and withdrawal beside the pay button ([#838](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/838)) ([5e0349e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5e0349e614272205e38c50da194daf4db85c4484))

## [3.412.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.412.3...v3.412.4) (2026-12-25)

### Bug Fixes

* **a11y:** the known findings of the accessibility check ([#841](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/841)) ([bc6dd04](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bc6dd04f6a95ae3f665bde1f9fbbb396ef0a1d55))

## [3.412.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.412.2...v3.412.3) (2026-12-25)

### Bug Fixes

* **cart:** an added product stays when an older cart read answers after it ([#845](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/845)) ([7094a25](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7094a25f5c62b230ef40e83dd7aa9249c42f5603))

## [3.412.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.412.1...v3.412.2) (2026-12-25)

### Bug Fixes

* **ssr:** a page waits at most 8 seconds for a Django that never answers ([#840](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/840)) ([e10a184](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e10a18419fa6d4432ee1293cf31abf415da29a6c)), closes [#834](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/834)

## [3.412.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.412.0...v3.412.1) (2026-12-25)

### Bug Fixes

* **webside:** the two microlearning pages do not scroll sideways on a phone ([#842](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/842)) ([ec203d2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ec203d2de36758a729982592d29c026ffd908c8b))

# [3.412.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.411.0...v3.412.0) (2026-12-25)

### Features

* **blog:** a quiz at the end of a post, with points for customers who finish it ([#839](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/839)) ([fd6af8f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fd6af8fd7de00abdc2a3767494df33d9c7cf3a45))
* **builder:** edit a page whose working part is a section ([#835](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/835)) ([98e87e3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/98e87e39d7abfc66ca9b8939815ac06e6fff7573))

# [3.411.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.410.0...v3.411.0) (2026-12-24)

### Features

* **builder:** a page's working part is a section, first on contact, feedback and withdrawal ([#832](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/832)) ([a8989f7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a8989f78771ecdeeaedffabc261f73857fdeb504))

# [3.410.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.409.0...v3.410.0) (2026-12-24)

### Features

* **blog:** the parts of a series and the level of a post, in every design ([#833](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/833)) ([c4b7379](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c4b7379bdce4a18c9ab3e3dd04648d7f79b468d1))

# [3.409.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.408.2...v3.409.0) (2026-12-24)

### Features

* **tenant:** a store's own redirects answer what would be not found ([#830](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/830)) ([c338e37](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c338e37be16483fc373d497866113206405fde8e))

## [3.408.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.408.1...v3.408.2) (2026-12-24)

### Bug Fixes

* **checkout:** keep the street number's focus on a busy page, and drive it with real keys ([#831](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/831)) ([9d78acc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9d78acc1955153e3ad0cbea0028bd5867e241f65))

## [3.408.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.408.0...v3.408.1) (2026-12-24)

### Bug Fixes

* **builder:** a section that fails takes only itself away ([#829](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/829)) ([3ed5854](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3ed5854839c6a50d6c3636ba7303a025ad17e3ea))

# [3.408.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.407.2...v3.408.0) (2026-12-24)

### Features

* **blog:** back to top, reading progress and listening on article pages ([#828](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/828)) ([da175bf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/da175bf8f255cba1ebb1690cf3a8f847ae8d6aa8))

## [3.407.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.407.1...v3.407.2) (2026-12-24)

### Bug Fixes

* **checkout:** say where the store delivers, and any limits, before the first step of an order ([#825](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/825)) ([b240720](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b2407202092aa7edce4a27fdc6ed65b32f03e6e4))

## [3.407.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.407.0...v3.407.1) (2026-12-24)

### Bug Fixes

* **app:** keep the page a visitor opened when a start-up script fails to download ([#827](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/827)) ([3a06749](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3a06749ebc59696057dbf8e60de9532d3a589109))

# [3.407.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.406.2...v3.407.0) (2026-12-24)

### Bug Fixes

* street number focus, a link search that did not answer, and hidden text ([#823](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/823)) ([6a83022](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6a830226f819a6d6d40b69a08f5c3ca699dc7378))
* **video:** ask a portrait poster for a portrait embed box ([#822](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/822)) ([8c808d5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8c808d583de57e090b6c002d19ec984a9eb3daa1))

### Features

* **builder:** quote, partners and contact band reach every design ([#826](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/826)) ([eda3978](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/eda3978d5966ea401b83af023bfdb6c0721f14f8))

## [3.406.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.406.1...v3.406.2) (2026-12-24)

### Bug Fixes

* **cache:** keep no page whose own sections could not be read ([#819](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/819)) ([ae8dea9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ae8dea92cb631b0bfbe8f0125f04fc5e3daaf04d))

## [3.406.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.406.0...v3.406.1) (2026-12-24)

### Bug Fixes

* **cache:** keep an error page's status while a render falls back to defaults ([#821](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/821)) ([45c8778](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/45c8778067a0d2eecc78dcded8c3c2bed8baea6d))

# [3.406.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.405.4...v3.406.0) (2026-12-24)

### Bug Fixes

* **auth:** keep session tokens on the server and fix the account security page ([#804](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/804)) ([26109d3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/26109d35af1139ca330d424e2593f8d360ac3b53))

### Features

* **legal:** show the EU notice of the legal guarantee before an order ([#818](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/818)) ([2736434](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2736434d298c4eb0bf14dfe6f19a3ec2e640d4a4))

## [3.405.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.405.3...v3.405.4) (2026-12-24)

### Bug Fixes

* **reviews:** say whether and how reviews come from people who bought the product ([#820](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/820)) ([b637419](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b6374196fd9df5a893690c88091bcf6dd5647109))

## [3.405.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.405.2...v3.405.3) (2026-12-24)

### Bug Fixes

* **auth:** empty the code boxes after a refused code and send each code once ([#794](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/794)) ([258f270](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/258f270b12065d5662974b8a9326424186563d4a))

## [3.405.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.405.1...v3.405.2) (2026-12-24)

### Bug Fixes

* **account:** let a shopper change their email, entering the code and staying signed in ([#787](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/787)) ([9ab5e59](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9ab5e59566002a114c97b156b7cfaafbca085046))

## [3.405.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.405.0...v3.405.1) (2026-12-24)

### Bug Fixes

* **checkout:** a corrected street number replaces the old one, never adding to it ([#791](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/791)) ([1341bf0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1341bf0618fa022246ff997f3ff50dfae501560e)), references [#767](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/767)

# [3.405.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.404.3...v3.405.0) (2026-12-24)

### Features

* **checkout:** the street and its number are one field ([#773](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/773)) ([552cf6d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/552cf6d279d05ba94b64b12a64328d4952902d82))

## [3.404.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.404.2...v3.404.3) (2026-12-24)

### Bug Fixes

* **i18n:** a link's language wins for a signed-in shopper, and the saved one is decided on the server ([#789](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/789)) ([dcd4229](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/dcd4229498d9ddd1d08832e2c5ec575afbef9e5b))

## [3.404.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.404.1...v3.404.2) (2026-12-24)

### Bug Fixes

* **features:** every route of a switched-off feature answers 404 without asking Django ([#788](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/788)) ([deee41a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/deee41ab59460aac805c89f002cf5872533fe248)), references [vasilistotskas/grooveshop-django-api#1184](https://github.com/vasilistotskas/grooveshop-django-api/issues/1184)

## [3.404.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.404.0...v3.404.1) (2026-12-24)

### Bug Fixes

* **auth:** keep what is typed before the page is ready in every server-drawn form ([#783](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/783)) ([c7ab1dc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c7ab1dcac6b753d25d43f2ac02c40ca6ce845b5d)), closes [#778](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/778)
* **order:** an order partly given back after its payment reads as paid, and the storefront proves itself to Django ([#782](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/782)) ([95a071c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/95a071c03920db3423eb9cef414eec9709d32d12)), references [vasilistotskas/grooveshop-django-api#1184](https://github.com/vasilistotskas/grooveshop-django-api/issues/1184)

# [3.404.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.403.2...v3.404.0) (2026-12-24)

### Features

* **product:** the manufacturer on every product page, and YouTube's rules for its videos ([#776](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/776)) ([57d8d8b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/57d8d8b839dcff7690580e7779085c5dd43b7deb)), references [vasilistotskas/grooveshop-django-api#1268](https://github.com/vasilistotskas/grooveshop-django-api/issues/1268) [grooveshop-django-api#1274](https://github.com/grooveshop-django-api/issues/1274)

## [3.403.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.403.1...v3.403.2) (2026-12-23)

### Bug Fixes

* **checkout:** the checkout opens when the regions cannot be read, and account forms keep what was typed ([#777](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/777)) ([c65574c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c65574c29422bc4fb6df03eca26b10321187e5b4)), closes [#770](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/770) [#771](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/771)
* **features:** a switched-off feature is refused before it reaches Django, and webside's two-step pages fit a phone ([#775](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/775)) ([14d9945](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/14d994561af9e8eeffcb756c0134fe2f92dd54cf)), references [vasilistotskas/grooveshop-django-api#1184](https://github.com/vasilistotskas/grooveshop-django-api/issues/1184)

## [3.403.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.403.0...v3.403.1) (2026-12-23)

### Bug Fixes

* **checkout:** in-app browsers can save and fill the shopper's details ([#769](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/769)) ([fe33b96](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fe33b96a4092f73cb7310da87a027b76d54c770a))
* **header:** a phone no longer gets the sign-in button before the page starts, and five small fixes ([#772](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/772)) ([629f074](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/629f074e0bbeb9f24cd8623afd08027791bcc19e)), closes [#768](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/768) [#758](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/758) [#691](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/691), references [vasilistotskas/grooveshop-django-api#1059](https://github.com/vasilistotskas/grooveshop-django-api/issues/1059) [vasilistotskas/grooveshop-django-api#1152](https://github.com/vasilistotskas/grooveshop-django-api/issues/1152) [#699](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/699) [vasilistotskas/grooveshop-docs#285](https://github.com/vasilistotskas/grooveshop-docs/issues/285) [vasilistotskas/grooveshop-django-api#1184](https://github.com/vasilistotskas/grooveshop-django-api/issues/1184)

# [3.403.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.402.3...v3.403.0) (2026-12-23)

### Features

* **blog:** an article's YouTube video is in its structured data ([#756](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/756)) ([8f61194](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8f611944d20a3e6ba5f8406904075e7008813f11)), closes [vasilistotskas/grooveshop-django-api#1239](https://github.com/vasilistotskas/grooveshop-django-api/issues/1239)

## [3.402.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.402.2...v3.402.3) (2026-12-23)

### Bug Fixes

* **content:** a wide table scrolls in its own box and never widens the page ([#757](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/757)) ([35dd0ea](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/35dd0ea542788f6d87a9d0a1d569ffcb1d895fa6)), closes [#755](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/755)

## [3.402.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.402.1...v3.402.2) (2026-12-23)

### Bug Fixes

* **texts:** the sentence a shopper accepts is locked in every design ([#753](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/753)) ([a695247](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a6952470d843e690272a9f81ed39bb0babb9eb6a)), closes [#730](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/730)

## [3.402.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.402.0...v3.402.1) (2026-12-23)

### Bug Fixes

* **account:** show the whole label of the Google button on a phone ([#752](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/752)) ([1000372](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1000372deab696ebff7bdd10ed813866d6c96637)), closes [#751](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/751)

# [3.402.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.401.3...v3.402.0) (2026-12-23)

### Features

* **checkout:** a buyer can refuse marketing email at checkout and sign-up ([#743](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/743)) ([90d1885](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/90d18859c0685563f983eb3603f273cecf942ad5)), closes [vasilistotskas/grooveshop-django-api#1199](https://github.com/vasilistotskas/grooveshop-django-api/issues/1199) [#738](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/738)

## [3.401.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.401.2...v3.401.3) (2026-12-23)

### Bug Fixes

* **a11y:** name the webside search and locker picker dialogs ([#750](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/750)) ([f1c0ded](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f1c0dedc811c488d6bd86c7fd9d15fce01f69ca1)), closes [#749](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/749)

## [3.401.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.401.1...v3.401.2) (2026-12-23)

### Bug Fixes

* **checkout:** leaving the checkout stops a pending retry ([#746](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/746)) ([046495b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/046495b1b7bfd77e20ff4b89a39e943567f0f94b)), closes [#745](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/745)

## [3.401.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.401.0...v3.401.1) (2026-12-22)

### Bug Fixes

* **checkout:** delivery descriptions use the full width on a phone ([#744](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/744)) ([3bca6b2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3bca6b24e6f418c9cd130b0ec9ee469bab3c51bb)), closes [#742](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/742)

# [3.401.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.400.1...v3.401.0) (2026-12-22)

### Features

* **blog:** a Google News sitemap for stores that publish news ([#741](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/741)) ([80e9781](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/80e9781cb2dfc59aea400374595972b6ecf3c7a8)), closes [vasilistotskas/grooveshop-django-api#1208](https://github.com/vasilistotskas/grooveshop-django-api/issues/1208)

## [3.400.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.400.0...v3.400.1) (2026-12-22)

### Bug Fixes

* **checkout:** a saved address fills the street number and the invoice fields ([#739](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/739)) ([2c650c5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2c650c5be55d697a04a99af4d26e9a5a30d29f1e)), closes [#737](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/737)

# [3.400.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.399.2...v3.400.0) (2026-12-22)

### Features

* **checkout:** a guest can ask to be reminded of the cart ([#734](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/734)) ([b84c8e9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b84c8e9db88b6320495db4af6f0259ed511f831b)), closes [vasilistotskas/grooveshop-django-api#1082](https://github.com/vasilistotskas/grooveshop-django-api/issues/1082) [vasilistotskas/grooveshop-django-api#1092](https://github.com/vasilistotskas/grooveshop-django-api/issues/1092)

## [3.399.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.399.1...v3.399.2) (2026-12-22)

### Bug Fixes

* **checkout:** offer every region of a country, not the first twelve ([#740](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/740)) ([52aad68](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/52aad684931c6caf2c5a6e14e6b94b52eb891b57))

## [3.399.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.399.0...v3.399.1) (2026-12-22)

### Bug Fixes

* **referral:** drop a kept invitation once the store pays the friend nothing ([#736](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/736)) ([126db57](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/126db57238d2259a1084a11eb1420b61f3e754f4))

# [3.399.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.398.0...v3.399.0) (2026-12-22)

### Features

* **storefront:** invite a friend, and Meta events from the server ([#735](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/735)) ([1eb70f7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1eb70f7d3179cca3457df836148b0f982de83325))

# [3.398.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.397.0...v3.398.0) (2026-12-22)

### Features

* **blog:** crop blog covers where the store chose ([#733](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/733)) ([229276e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/229276e8f85dacb4484295172519a0751f2ae4f0))

# [3.397.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.396.4...v3.397.0) (2026-12-21)

### Features

* **storefront:** guest orders join the account, delivery date, blog FAQ and category texts, pay way note, shipping meter ([#731](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/731)) ([c22a997](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c22a99719f90bdf7626a09e3aca807968718bb08))

## [3.396.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.396.3...v3.396.4) (2026-12-20)

### Bug Fixes

* **blog:** a like sends the state the shopper wants, and a guest's like or reply opens sign-in ([#727](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/727)) ([b4c5631](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b4c56316e9605a18ae3e3fd18df3239714f6174b)), closes [#720](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/720), references [#720](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/720) [#720](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/720) [#716](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/716) [#720](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/720) [#720](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/720) [#720](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/720)

## [3.396.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.396.2...v3.396.3) (2026-12-20)

### Bug Fixes

* **consent:** the consent state follows the consent cookies across tabs and a restored cached page ([#729](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/729)) ([f4bd6b5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f4bd6b5c81aba65d78db31f4469b7a29e0b5d082)), references [#728](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/728) [#728](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/728) [#728](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/728) [#728](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/728) [#728](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/728) [#728](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/728) [#728](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/728) [#728](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/728)

## [3.396.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.396.1...v3.396.2) (2026-12-20)

### Bug Fixes

* **images:** image backgrounds reach media-stream as #RRGGBB, so a colour other than white renders ([#726](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/726)) ([a1900bb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a1900bbe0cf7b83c1a84a839bbbaa3b95dea7698)), references [#725](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/725)

## [3.396.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.396.0...v3.396.1) (2026-12-20)

### Bug Fixes

* **consent:** accept no longer grants a storage the banner does not name ([#723](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/723)) ([f3cb3fa](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f3cb3fa4ca7058394be8e004f16af36081059dfc)), closes [#721](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/721)

# [3.396.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.395.0...v3.396.0) (2026-12-19)

### Features

* **consent:** a compact, layered cookie banner for every design ([#718](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/718)) ([c449ff9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c449ff905620fcf94ed144e3a46a38c466c584a1))

# [3.395.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.394.0...v3.395.0) (2026-12-19)

### Features

* **analytics:** Clarity purchase and checkout step events, with guest sign-in, blog card and robots fixes ([#713](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/713)) ([117423c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/117423c84fb20f5ac8cbc0bc137b48ed12601d39)), closes [#700](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/700) [#676](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/676) [#665](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/665) [#669](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/669) [#711](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/711), references [#676](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/676)

# [3.394.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.393.0...v3.394.0) (2026-12-19)

### Features

* **blog:** a post's marker decides where the inside-the-article sections go ([#717](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/717)) ([f216883](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f21688389514bce2370d4f65017b47fd00d40186))

# [3.393.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.392.3...v3.393.0) (2026-12-19)

### Features

* **checkout:** send the legal-text versions the shopper was shown ([#712](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/712)) ([31ffa53](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/31ffa53dc8e40027a18a23438b08506ed646a747))

## [3.392.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.392.2...v3.392.3) (2026-12-19)

### Bug Fixes

* **builder:** preview blog post templates on a post, and offer only the sign-in providers that work ([#710](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/710)) ([41edf67](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/41edf675b61f3f22e76da6ad8f94536d558a7b16)), closes [#703](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/703) [#702](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/702)

## [3.392.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.392.1...v3.392.2) (2026-12-19)

### Bug Fixes

* **server:** drop the unused settings route, pin the Nitro cache names Django purges, and forget loyalty data on sign-out ([#709](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/709)) ([7e9f90f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7e9f90fc9d55131d5d6cf02ec3b8298a653ed85c)), closes [#708](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/708), references [grooveshop-django-api#1144](https://github.com/grooveshop-django-api/issues/1144)

## [3.392.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.392.0...v3.392.1) (2026-12-19)

### Bug Fixes

* **legal:** withdrawal terms before the order, truthful cookie texts and equal-weight cookie choices ([#707](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/707)) ([9d1c5ab](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9d1c5aba0c7dd7da9a520b02bc0ed2e45bf59159)), closes [#706](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/706)

# [3.392.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.391.0...v3.392.0) (2026-12-18)

### Features

* **analytics:** sign-up, sign-in and newsletter events for every method ([#698](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/698)) ([bf1133e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bf1133e5f8ba0bdcd0d8c4e7118774e6f093581c))

# [3.391.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.390.0...v3.391.0) (2026-12-18)

### Features

* **builder:** a band inside the article, before the heading nearest its middle ([#701](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/701)) ([a8b99dd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a8b99dd40c62bb63c32b4fd4d079fb00b4e9a9eb)), references [#670](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/670)

# [3.390.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.389.0...v3.390.0) (2026-12-18)

### Features

* **checkout:** the region fills in from the postcode ([#697](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/697)) ([d1d9975](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d1d9975e77e261558c4421c70dda8ed098e7a1f2))

# [3.389.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.388.1...v3.389.0) (2026-12-18)

### Features

* **storefront:** webside P1 small items: share links, article image viewer, sign-in terms line, shared sign-out ([#696](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/696)) ([e69a514](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e69a514e10ac829a1107a4584b44340189c01f34)), references [vasilistotskas/grooveshop-django-api#1121](https://github.com/vasilistotskas/grooveshop-django-api/issues/1121)

## [3.388.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.388.0...v3.388.1) (2026-12-18)

### Bug Fixes

* **storefront:** keep the server's page when a section's script fails to download ([#695](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/695)) ([e7ddebf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e7ddebfb4f3caca716e1e09815e318bcd3d30598))

# [3.388.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.387.5...v3.388.0) (2026-12-18)

### Features

* **analytics:** send list and promotion events to GA4 in every design ([#694](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/694)) ([2d55da7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2d55da7990eb6db6c9db2767be0f838a5e4f0742))

## [3.387.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.387.4...v3.387.5) (2026-12-17)

### Bug Fixes

* **blog:** hide zero counts, offer a comment button, and keep jumped-to headings clear of the sticky header ([#692](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/692)) ([6d82941](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6d8294192dda8a636082b222024fa9ba884f96ba))

## [3.387.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.387.3...v3.387.4) (2026-12-17)

### Bug Fixes

* **deps:** Nuxt UI 4.13.3, @nuxt/scripts 1.4.1 and the rest of the December round ([#693](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/693)) ([08bb044](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/08bb044d100e65de5f3b6447a599a8158d258162))

## [3.387.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.387.2...v3.387.3) (2026-12-17)

### Bug Fixes

* **deps:** update vite, vue-router and nine more packages; patch semver ([#690](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/690)) ([6de4d48](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6de4d48a276daa81588b2b189b9313c6d1d96335))

## [3.387.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.387.1...v3.387.2) (2026-12-16)


### Bug Fixes

* **app:** product text on older phones, no invented price end date, empty checkout goes to the cart ([#686](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/686)) ([224e5ad](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/224e5ad0b8cca0d01be7220a5ace466a07ebd059)), closes [#679](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/679) [#680](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/680) [#681](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/681) [#682](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/682) [#685](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/685)

## [3.387.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.387.0...v3.387.1) (2026-12-15)


### Bug Fixes

* **cart:** every design shows Django's payable total ([#662](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/662)) ([9a06eee](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9a06eee878dfaa3e9397e97a4dc2c95e948574dc))

# [3.387.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.386.0...v3.387.0) (2026-12-15)


### Features

* **analytics:** send the GA4 client context and Google's click id with the order ([#660](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/660)) ([a613c10](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a613c10b4cb744bddcf151a285535f7c2d671683))

# [3.386.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.385.0...v3.386.0) (2026-12-14)


### Features

* **withdrawal:** the EU withdrawal function in every design ([#661](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/661)) ([8e7172e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8e7172ea0e65e42d0f8552012f01b8383f1715f0))

# [3.385.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.384.2...v3.385.0) (2026-12-14)


### Bug Fixes

* **analytics:** complete GA4 ecommerce events ([#657](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/657)) ([33cfc38](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/33cfc387e312be684e3c3804b8b44da57717811d)), closes [#653](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/653)
* **webside:** the product page offers the price and add to cart at load on a phone ([#658](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/658)) ([3f2d85e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3f2d85e88e808d5279416baede2a5a77f8327080)), closes [#652](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/652)


### Features

* **analytics:** a BlogRead event when a shopper reads a blog post ([#654](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/654)) ([53765bf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/53765bfd53544f18f039a8a24ab0fec9eeb8089e)), closes [#650](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/650)
* **checkout:** the order summary shows the cheapest delivery from the first step ([#655](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/655)) ([ab32642](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ab3264295fcef238324180b0a70b722691cee61d)), closes [#651](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/651)

## [3.384.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.384.1...v3.384.2) (2026-12-14)


### Bug Fixes

* **seo:** paginated lists link every page and name their own page as canonical ([#648](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/648)) ([c4596ed](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c4596ed81a0c702b07f7846c62efff67721e66fd)), closes [#642](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/642)

## [3.384.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.384.0...v3.384.1) (2026-12-14)


### Bug Fixes

* **analytics:** purchases without ad consent, and signups counted and passed to Django with their consent ([#646](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/646)) ([3850a9c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3850a9c8e04f0f271abcb44e3cc394399fb5c1b3)), closes [#641](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/641) [vasilistotskas/grooveshop-django-api#1052](https://github.com/vasilistotskas/grooveshop-django-api/issues/1052) [#641](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/641)
* **checkout:** the order button says the order means paying; a notice replaces the terms checkbox ([#647](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/647)) ([79e262b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/79e262bbc4b5f8e92cbaa8f9d9fb04f63e9e8bb7)), closes [#640](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/640) [#643](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/643) [#640](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/640)
* Google Ads pixel through the CSP, webside titles and cart button, blog share text ([#649](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/649)) ([e75c874](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e75c874e0cc0f553b31f5181b41e109173794b43)), closes [#839](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/839) [#644](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/644) [#645](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/645)

# [3.384.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.383.1...v3.384.0) (2026-12-14)


### Features

* **builder:** the search band's field and the contact links as parts ([#627](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/627)) ([6b9ced3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6b9ced3c3e867756805d1ff8f329eec5f01945f4))

## [3.383.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.383.0...v3.383.1) (2026-12-14)


### Bug Fixes

* **builder:** data references name only loadable records, and record reads never join a pre-purge read ([#639](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/639)) ([0b1b995](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0b1b995cf44fd396e9ba5fe8ecf3304faf3fb78c))

# [3.383.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.382.1...v3.383.0) (2026-12-14)


### Features

* **builder:** What's new in the page editor, the launch entries and the entry checks ([#638](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/638)) ([ae25ffd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ae25ffd65b15c7d553d9d86591ac894c6e9f98d7)), closes [#633](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/633)

## [3.382.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.382.0...v3.382.1) (2026-12-13)


### Bug Fixes

* **builder:** the editor's Greek follows the owner's glossary ([#637](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/637)) ([4317b2c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4317b2cdbd43f8e67d30a83a91163f082d8f26ab))

# [3.382.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.381.0...v3.382.0) (2026-12-13)


### Features

* **builder:** a newsletter band can name its newsletter ([#635](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/635)) ([c15f68b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c15f68be04b172d0586c0b27e07ba8768a9f7824))

# [3.381.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.380.0...v3.381.0) (2026-12-13)


### Features

* **builder:** open slots, a section part that takes elements ([#631](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/631)) ([7e97fce](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7e97fce640c59125f492079a82834307127d96f9))

# [3.380.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.379.1...v3.380.0) (2026-12-13)


### Features

* **builder:** pick any node on the canvas, not only sections and parts ([#629](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/629)) ([bcddf49](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bcddf492b12d6ec816cf1b3b4258be43ede3bb7a))

## [3.379.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.379.0...v3.379.1) (2026-12-12)


### Bug Fixes

* **builder:** draw a menu link's icon and the media-text spec cards in every design, drop the footer column icon ([#624](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/624)) ([92f0c69](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/92f0c69de846b15eede648429d430887be73ee5a))

# [3.379.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.378.0...v3.379.0) (2026-12-12)


### Features

* **builder:** a menu link can point at a product or a category ([#623](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/623)) ([2f45ea7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2f45ea7d481833b142db4ffde6cfd87b915c1c9f))

# [3.378.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.377.0...v3.378.0) (2026-12-12)


### Features

* **builder:** badge, separator, alert and avatar elements, drawn by own Nuxt UI components ([#628](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/628)) ([6758a67](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6758a6745124abbe007851869edea6cf884eec52))

# [3.377.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.376.2...v3.377.0) (2026-12-12)


### Features

* **builder:** serve the reserved path segments in the catalogue ([#626](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/626)) ([483c9a7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/483c9a7261d7a9d8d7c80ffcdd08ef2e83ff0066))

## [3.376.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.376.1...v3.376.2) (2026-12-12)


### Bug Fixes

* **openapi:** regenerate from django v3.294.8 (builder error param, guest createOrder) ([#625](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/625)) ([16bc4de](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/16bc4dea390ee4cbce22b83388b414521a0a217f))

## [3.376.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.376.0...v3.376.1) (2026-12-12)


### Bug Fixes

* **app:** keep the server-rendered page when the app cannot start in the browser ([#620](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/620)) ([1628b4f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1628b4fcc4337c6ff68fe854dcf44b0c84b747ea)), closes [#609](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/609) [#609](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/609) [#609](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/609)

# [3.376.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.375.5...v3.376.0) (2026-12-12)


### Features

* **builder:** every block describes its look and use for agents ([#619](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/619)) ([06cc0a5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/06cc0a50834a8565621f03c15a2a354deef8c5b7)), closes [#603](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/603) [#603](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/603) [#603](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/603)

## [3.375.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.375.4...v3.375.5) (2026-12-12)


### Bug Fixes

* **app:** keep the server-rendered page when the app cannot start ([#618](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/618)) ([abc7006](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/abc7006b1fffd6e576d1f9217f22cf098ff63a55)), closes [#609](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/609) [#609](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/609)

## [3.375.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.375.3...v3.375.4) (2026-12-11)


### Bug Fixes

* **deps:** bump Nuxt UI 4.13.2, vue-router 5.7, @nuxtjs/seo 6.2, @nuxt/test-utils 4.5 and pnpm 12.29 ([#617](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/617)) ([598bdb1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/598bdb139266667d290abcfa46d51249ceb4feab))

## [3.375.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.375.2...v3.375.3) (2026-12-10)


### Bug Fixes

* **api:** regenerate the API types for the view counts' empty 204 ([#616](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/616)) ([a9a3f75](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a9a3f7505830d8368cffbbf0849ef02f139620c2)), closes [#1004](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1004)

## [3.375.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.375.1...v3.375.2) (2026-12-10)


### Performance Improvements

* **server:** copy only the written runtime-config branch per request; view counts answer 204 ([#615](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/615)) ([1570724](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1570724d74f22717ce5d814ed655bce6623e46cb)), closes [#1004](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1004)

## [3.375.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.375.0...v3.375.1) (2026-12-10)


### Bug Fixes

* **deps:** bump comark 0.10, @nuxtjs/i18n 10.8, Vue 3.5.47, Node 26.15 and pnpm 12.28 ([#611](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/611)) ([eb60990](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/eb60990672208126849be441c8dde3a84aab22eb))

# [3.375.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.374.0...v3.375.0) (2026-12-09)


### Features

* **logging:** name the page on every browser error report ([#610](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/610)) ([4cf78ce](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4cf78ce945e1b094b043c8d2a72ccaf07f346ad1)), closes [#609](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/609) [#609](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/609)

# [3.374.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.373.0...v3.374.0) (2026-12-09)


### Features

* **cart:** drawer on every add, shipping from X, a stepper that waits, no zoom on fields, 3-per-row cards ([#608](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/608)) ([b2cc3e8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b2cc3e88e61d49ec425bb109a32a78f4ae806ac1)), closes [#607](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/607)

# [3.373.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.372.2...v3.373.0) (2026-12-08)


### Features

* **cart:** the cart drawer in every design, and a store preference for its suggestions ([#606](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/606)) ([a45073c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a45073c45fa802423c3252c34667533de4f144b7))

## [3.372.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.372.1...v3.372.2) (2026-12-06)


### Bug Fixes

* **openapi:** regenerate the schema without the removed agent delegated payment ([#602](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/602)) ([ee48876](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ee48876d88d9fe0646525c856e75968ef7dd38d4)), closes [vasilistotskas/grooveshop-django-api#927](https://github.com/vasilistotskas/grooveshop-django-api/issues/927)

## [3.372.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.372.0...v3.372.1) (2026-12-06)


### Performance Improvements

* **build:** import the locale list with its extension in the i18n config ([#587](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/587)) ([d43dc5f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d43dc5f0279e1d5d65bc8bdda3494bcaeb3c8922))

# [3.372.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.371.0...v3.372.0) (2026-12-06)


### Features

* **builder:** a Brand voice panel in the page editor, and the assistant says when it uses it ([#586](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/586)) ([8564e8f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8564e8fcc2d16d2846b752dbcb935378d393670e)), closes [#915](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/915)

# [3.371.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.370.0...v3.371.0) (2026-12-05)


### Features

* **builder:** media_text's picture and button as parts ([#585](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/585)) ([2525acf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2525acff4ff73c87cf7bb82751fabd0898fd717f)), closes [#580](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/580) [#572](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/572)

# [3.370.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.369.2...v3.370.0) (2026-12-05)


### Features

* **builder:** the heroes' buttons, pictures and search as parts ([#584](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/584)) ([8027dc0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8027dc068022baa8b5cf915d3d5be0061e169de3))

## [3.369.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.369.1...v3.369.2) (2026-12-05)


### Bug Fixes

* **builder:** the editor names the pages that link to a page it cannot delete ([#583](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/583)) ([e8b8125](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e8b812583bb605905683e4c8e1d2756478837157))

## [3.369.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.369.0...v3.369.1) (2026-12-05)


### Bug Fixes

* **builder:** remove the old image settings and upgrade saved copies past them ([#582](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/582)) ([a3935b7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a3935b7e43d889ca91d0b7b73ee8a5cc3cfe3232))

# [3.369.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.368.2...v3.369.0) (2026-12-04)


### Features

* **builder:** the content bands' buttons as button parts ([#579](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/579)) ([ee42913](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ee42913ebf64e8ad19bf9b1e49fdc0adc5aac452)), closes [#569](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/569) [#570](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/570)

## [3.368.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.368.1...v3.368.2) (2026-12-04)


### Bug Fixes

* **deps:** bump nuxt 4.7.1, vite 8.4, i18n 10.7, vitest 5.1.2, pnpm 12.25.1 and the other outdated packages ([#562](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/562)) ([d4614db](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d4614dbcdd3792d97f10877904a5ab716831d661)), closes [nuxt/icon#593](https://github.com/nuxt/icon/issues/593) [#id](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/id)

## [3.368.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.368.0...v3.368.1) (2026-12-03)


### Bug Fixes

* **cache:** list the cache once per purge phase and remove keys in batches ([#576](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/576)) ([a426937](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a426937543a98ffc43b851b657677e0443ff71b0))

# [3.368.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.367.2...v3.368.0) (2026-12-02)


### Features

* **builder:** the product and blog bands' "see all" link as a button part ([#573](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/573)) ([e313f57](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e313f5728b41a8eff08f110b21d60fcb241241b1)), closes [#556](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/556) [#569](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/569) [vasilistotskas/grooveshop-agent-gateway#256](https://github.com/vasilistotskas/grooveshop-agent-gateway/issues/256)

## [3.367.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.367.1...v3.367.2) (2026-12-02)


### Bug Fixes

* **builder:** read a made part's translations at its block's current version, and give a hashed part id a form no plain id can take ([#563](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/563)) ([f754f9a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f754f9a9b48ecb23343c97cafe50f93530059442))

## [3.367.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.367.0...v3.367.1) (2026-12-02)


### Bug Fixes

* **deps:** clear the cross-spawn and minimatch Dependabot alerts ([#560](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/560)) ([b1f8dd3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b1f8dd32428ed6ef23dcefbdb29fd8909357a48d))

# [3.367.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.366.0...v3.367.0) (2026-12-02)


### Features

* **builder:** a section's static parts, starting with hero_showcase's buttons ([#557](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/557)) ([47a53cd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/47a53cd436750a9e2f54b291ad84b41f5b70c7df))

# [3.366.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.365.2...v3.366.0) (2026-12-01)


### Bug Fixes

* **builder:** sign in from the editor's signed-out screens; hide 0-hit chat searches ([#553](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/553)) ([c4e1c3e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c4e1c3e28775e76a5fca5d8f8e58cf6fd8a2e173)), closes [#549](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/549) [#548](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/548) [#548](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/548) [#549](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/549)


### Features

* **builder:** ask the assistant about the whole page ([#554](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/554)) ([393d707](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/393d70746156edcf1f11f01a85035af28ad46dd1)), closes [#550](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/550)
* **builder:** create and delete the store's own pages in the editor ([#555](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/555)) ([8f47e3d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8f47e3d759629ba148b4fb78ce1993dd5df57930)), closes [#551](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/551)

## [3.365.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.365.1...v3.365.2) (2026-11-30)


### Bug Fixes

* **openapi:** regenerate from the schema that declares the 204 and 202 statuses, and drop the order place field ([#547](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/547)) ([0299a36](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0299a36829d6fc4a92cafcb2e9e62075f85790e3)), closes [#684](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/684) [#684](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/684)

## [3.365.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.365.0...v3.365.1) (2026-11-30)


### Bug Fixes

* **builder:** a share link the store refuses shows the expired page with a 404, not unavailable with a 503 ([#544](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/544)) ([ec4138f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ec4138f32d8ac7622a05b3947d2022ba47285038)), closes [#543](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/543)

# [3.365.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.364.1...v3.365.0) (2026-11-30)


### Features

* **builder:** share-preview pages may be framed by any https site; chat product lists keep their own cards; a signed-out editor reads no session ([#540](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/540)) ([8aa29d6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8aa29d68b22c32e217baa5edfec38a2c924e633e)), closes [#538](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/538) [#539](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/539) [#542](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/542)

## [3.364.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.364.0...v3.364.1) (2026-11-30)


### Bug Fixes

* **builder:** the editor says a block whose feature is off is hidden on the store, not that the page cannot be saved ([#541](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/541)) ([c4177f1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c4177f1521f458d43fbadf1eee9175b4f7f1b6fe))

# [3.364.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.363.1...v3.364.0) (2026-11-29)


### Features

* **builder:** the page editor's AI assistant ([#537](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/537)) ([5190f7f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5190f7fece7178cb5e88b176c7165c86e8c12522))

## [3.363.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.363.0...v3.363.1) (2026-11-29)


### Bug Fixes

* **builder:** regenerate the API types with the reviewed revisions required, show the AI app in the history ([#536](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/536)) ([3a60d7e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3a60d7eb91bb1f5b2ba3289d0d90b4120555a470))

# [3.363.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.362.0...v3.363.0) (2026-11-29)


### Features

* **builder:** the editor sends the revisions the person reviewed ([#535](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/535)) ([1efc535](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1efc53504f2b19269240920f7e69f81f2d539985))

# [3.362.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.361.2...v3.362.0) (2026-11-28)


### Features

* **builder:** serve the theme's actionShades and hold themeScaleFrom to shared vectors ([#534](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/534)) ([d920536](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d9205366f0404e6b058c253ac349e2f06fd6426d))

## [3.361.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.361.1...v3.361.2) (2026-11-26)


### Bug Fixes

* **account:** a refusal to delete for want of a confirmation goes through the auth flow ([#529](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/529)) ([d86fd37](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d86fd37ef93d5abf564f9e3e0e6ee83cbaa42f8e))

## [3.361.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.361.0...v3.361.1) (2026-11-26)


### Bug Fixes

* **account:** confirm it is the shopper before deleting the account ([#528](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/528)) ([4867671](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4867671b7b266256584daddb67391601d9e24502))

# [3.361.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.360.1...v3.361.0) (2026-11-25)


### Features

* **auth:** confirm it is you with a code emailed to the shopper ([#526](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/526)) ([236d983](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/236d983e18e283895f997ade4c376926a8763469))

## [3.360.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.360.0...v3.360.1) (2026-11-25)


### Bug Fixes

* **recommendation:** each showing of a strip reports under the id Django minted for it ([#527](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/527)) ([cf6a4c4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cf6a4c4ecd2635040cc10453fd02410e02a2f313))

# [3.360.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.359.2...v3.360.0) (2026-11-25)


### Features

* **checkout:** offer only the regions a store delivers to, price the region's zone, and name the regions a regional rate applies to ([#522](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/522)) ([42c3e41](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/42c3e41b73368593489f2ccf2873fbdbab8fb9b6)), closes [#222](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/222) [#222](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/222)

## [3.359.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.359.1...v3.359.2) (2026-11-25)


### Bug Fixes

* **deps:** Nuxt 4.7.0 with its three security fixes, and current dependencies ([#525](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/525)) ([b82503c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b82503c1080528e965ba694ef90a73230a88edd2)), closes [unjs/unhead#1034](https://github.com/unjs/unhead/issues/1034)

## [3.359.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.359.0...v3.359.1) (2026-11-25)


### Bug Fixes

* **api:** regenerate from Django v3.270.4, the pay-first routes are gone ([#524](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/524)) ([89f9803](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/89f9803d7b08d99a9891f78497fa640496da3f77))

# [3.359.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.358.1...v3.359.0) (2026-11-24)


### Features

* **seo:** a category page states its og:image size; regenerate from Django v3.270.1 ([#521](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/521)) ([222a313](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/222a313e221adea8ce60ef04e1d9827756a2c799)), closes [vasilistotskas/grooveshop-django-api#813](https://github.com/vasilistotskas/grooveshop-django-api/issues/813) [#793](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/793) [#825](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/825)

## [3.358.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.358.0...v3.358.1) (2026-11-24)


### Bug Fixes

* **checkout:** an order the deductions cover whole goes straight to success ([#520](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/520)) ([ddddc98](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ddddc98a7a3b433d32b45dde179e5fd48fdb8217))

# [3.358.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.357.1...v3.358.0) (2026-11-23)


### Features

* **checkout:** place the Stripe order first and pay it on the hosted page ([#519](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/519)) ([aaf7acf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/aaf7acfdae341db246911993aa69454320aeea37)), closes [vasilistotskas/grooveshop-django-api#818](https://github.com/vasilistotskas/grooveshop-django-api/issues/818)

## [3.357.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.357.0...v3.357.1) (2026-11-23)


### Bug Fixes

* **api:** stop requiring the BOX NOW partner id in the store config ([#518](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/518)) ([e97f2d8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e97f2d814397b408fd955048f8bca4c7c67d8fce))

# [3.357.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.356.0...v3.357.0) (2026-11-23)


### Features

* **checkout:** pick BOX NOW lockers in the shared picker, only those that fit the order ([#517](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/517)) ([340b9a1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/340b9a1f88ea1f8d41c0158182a879206a65eeee)), closes [#767](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/767) [#793](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/793) [#793](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/793) [#507](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/507)

# [3.356.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.355.0...v3.356.0) (2026-11-23)


### Features

* **blog:** draw a blog category's icon from its own data ([#515](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/515)) ([5bf60e2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5bf60e2ec645517b97155b09e155785471bb58a6))

# [3.355.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.354.0...v3.355.0) (2026-11-23)


### Features

* **product:** a compact restock button on product cards ([#513](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/513)) ([91aba95](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/91aba95991e409ef09d7dd436dc3d4d1b8eb91cf))

# [3.354.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.353.0...v3.354.0) (2026-11-22)


### Features

* **product:** say what shipping the product costs on its delivery row ([#510](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/510)) ([88aef78](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/88aef788a6307f24f803b471df9812cdcc7e799e)), closes [#793](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/793) [#507](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/507) [#793](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/793) [#507](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/507) [#793](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/793) [#793](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/793)

# [3.353.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.352.0...v3.353.0) (2026-11-22)


### Features

* **seo:** state the size the media service serves each og and Article image at ([#514](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/514)) ([f083c99](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f083c9949785c19008ee7014268ded17253479bb))

# [3.352.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.351.0...v3.352.0) (2026-11-22)


### Features

* **builder:** publish the builder's icon list in the catalogue ([#512](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/512)) ([6ad2b59](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6ad2b59f8966985dfd0d23693511d0b9ab7b4098))

# [3.351.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.350.0...v3.351.0) (2026-11-22)


### Features

* **blog:** article images in three shapes and responsive covers ([#511](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/511)) ([1030fd5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1030fd556f6927bc34f2c707012f14efac75cff5))

# [3.350.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.349.0...v3.350.0) (2026-11-21)


### Features

* **footer:** social links in every design; webside menu icons and product text size ([#509](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/509)) ([8bd070b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8bd070b72df89293dcbf7d79abadfc0860f75852))

# [3.349.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.348.1...v3.349.0) (2026-11-21)


### Features

* **checkout:** an address line 2, at checkout and in the address book ([#506](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/506)) ([7588c8f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7588c8fb3d25edfaf3fd308cf8222f99650d439d)), closes [#767](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/767) [#769](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/769)

## [3.348.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.348.0...v3.348.1) (2026-11-21)


### Bug Fixes

* **api:** accept the response shapes the next Django release declares ([#507](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/507)) ([c7b0468](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c7b04689e2e47da08ba833968f241b01e12a0666)), closes [#793](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/793) [vasilistotskas/grooveshop-django-api#684](https://github.com/vasilistotskas/grooveshop-django-api/issues/684)

# [3.348.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.347.0...v3.348.0) (2026-11-21)


### Features

* **checkout:** ask a pickup order for no address ([#505](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/505)) ([3f2b56f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3f2b56f39c7b188fe8a8e89d16241b9da39b71f2)), closes [#767](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/767)

# [3.347.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.346.1...v3.347.0) (2026-11-21)


### Features

* **checkout:** place an order only of the cart it was quoted for ([#504](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/504)) ([e0bab57](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e0bab5718652cd6d4d71cb595578a4bc295a6784))

## [3.346.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.346.0...v3.346.1) (2026-11-20)


### Bug Fixes

* **websocket:** back off across sockets that die young, one log line per drop ([#503](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/503)) ([94101ae](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/94101aef9fc085c9ea69137917bc48914a2d76c5)), closes [#414](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/414) [#414](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/414)

# [3.346.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.345.3...v3.346.0) (2026-11-20)


### Features

* **checkout:** pay an unpaid online order from its page ([#501](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/501)) ([65d7227](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/65d7227614d00a88b2c5f61451b2574697de3dac)), closes [#445](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/445)

## [3.345.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.345.2...v3.345.3) (2026-11-20)


### Bug Fixes

* **deps:** move the last minimatch 10 copies to 11.0.1+ ([#500](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/500)) ([abac1ac](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/abac1ac5b88fc0263acc78df9f72c4f133b00505))

## [3.345.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.345.1...v3.345.2) (2026-11-20)


### Performance Improvements

* **warm-cache:** render on every storefront pod and wait for the rollout itself ([#499](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/499)) ([da76007](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/da76007f225d1cd8755e3b48b5740e90db4beb8a))

## [3.345.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.345.0...v3.345.1) (2026-11-20)


### Bug Fixes

* **blog:** a store without customer accounts draws no post like button ([#498](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/498)) ([bc95b70](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bc95b70e982d0edfb327b3bff75426e5434b2a68)), closes [vasilistotskas/grooveshop-django-api#198](https://github.com/vasilistotskas/grooveshop-django-api/issues/198)

# [3.345.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.344.4...v3.345.0) (2026-11-19)


### Features

* **checkout:** show Django's quote as the one total and send its expected total ([#497](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/497)) ([712c70f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/712c70f081f4fa263d3b9896810a8f688bdd6fa9)), closes [vasilistotskas/grooveshop-django-api#635](https://github.com/vasilistotskas/grooveshop-django-api/issues/635)

## [3.344.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.344.3...v3.344.4) (2026-11-19)


### Bug Fixes

* **deps:** patch fast-xml-parser and minimatch on the production paths ([d83e32a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d83e32a2c3b747a7617371e2698eb9c6dfe6933a))

## [3.344.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.344.2...v3.344.3) (2026-11-19)


### Bug Fixes

* **products:** the webside filter sidebar no longer leaves a timer behind when it unmounts ([1bedb07](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1bedb07dce43806216184de1685805db0e4baa2e))

## [3.344.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.344.1...v3.344.2) (2026-11-17)


### Bug Fixes

* **builder:** the blog post grid's help no longer names a Load more button ([#496](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/496)) ([5d94f15](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5d94f15c7704e4e35df80aa957af6f5694956ae3))

## [3.344.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.344.0...v3.344.1) (2026-11-16)


### Bug Fixes

* **account:** the favourites lists render each card as the list item ([#495](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/495)) ([50a3379](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/50a3379802331579bbaad17f014888b4a993846e)), closes [#462](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/462) [#460](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/460)

# [3.344.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.343.0...v3.344.0) (2026-11-16)


### Features

* **builder:** an optional choice never holds the look its Default draws ([#489](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/489)) ([0276a7e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0276a7ee2299958f622b56bcf53ee8c2da023690)), closes [vasilistotskas/grooveshop-storefront-ui-node-nuxt#469](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/469)

# [3.343.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.342.0...v3.343.0) (2026-11-16)


### Features

* **builder:** warn on the dark accent too faint as small text ([#487](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/487)) ([62c4e8e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/62c4e8e7630f1adff0b7247bc0d082ad78f31ab2)), closes [grooveshop-django-api#686](https://github.com/grooveshop-django-api/issues/686) [#466](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/466) [#ff3cc3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/ff3cc3) [#464646](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/464646) [grooveshop-django-api#714](https://github.com/grooveshop-django-api/issues/714) [#466](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/466) [#ff3cc3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/ff3cc3) [#d200a5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/d200a5) [grooveshop-django-api#714](https://github.com/grooveshop-django-api/issues/714)

# [3.342.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.341.6...v3.342.0) (2026-11-15)


### Bug Fixes

* **chat:** a turn that failed after a cart change still claims or refreshes the cart ([#485](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/485)) ([70f7719](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/70f771929f86e77308dc5ba4836337bc46482c6b))


### Features

* **accounts:** a store without customer accounts shows no sign-in, account or identity surface ([#484](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/484)) ([8b3dc77](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8b3dc77dd452942a21db2d8525837220dc22ae2c)), closes [grooveshop-django-api#709](https://github.com/grooveshop-django-api/issues/709) [vasilistotskas/grooveshop-django-api#198](https://github.com/vasilistotskas/grooveshop-django-api/issues/198)
* **builder:** contrast rules carry their names and a small-text accent rule ([#483](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/483)) ([da030f4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/da030f4d1e632b2424fe52ca4ec3fdb63b0d2c42)), closes [#714](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/714) [#487](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/487) [#466](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/466)
* **builder:** the settings form offers only what the store's design draws ([#482](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/482)) ([87e3141](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/87e3141fa4a0f4875aeed8719d383a07a1589239)), closes [#465](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/465)
* **builder:** the version history covers the theme and the section groups ([#481](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/481)) ([23b767f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/23b767f40a7154e315643fcb763620a91dabdfa2)), closes [#472](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/472)

## [3.341.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.341.5...v3.341.6) (2026-11-15)


### Bug Fixes

* **i18n:** the English checkout bundle holds every key the Greek one has ([#486](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/486)) ([886c3fa](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/886c3fa497f34f163aa784e6912021ac293003d6)), closes [#183](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/183)

## [3.341.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.341.4...v3.341.5) (2026-11-15)


### Bug Fixes

* **storefront:** contact h1, in-flight renders during a builder purge, Redis fallback, cross-tab sign-in, home CLS, fee-waiver docstring ([#479](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/479)) ([cdbb5dc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cdbb5dc5b5f14761dce4545308dc033c9919d25a)), closes [#446](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/446) [#453](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/453) [#419](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/419) [#454](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/454) [#461](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/461) [#467](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/467)

## [3.341.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.341.3...v3.341.4) (2026-11-15)


### Bug Fixes

* **blog:** a comment by a deleted account parses and is signed as one ([#480](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/480)) ([9cc8828](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9cc8828724b29b0020fa698579ecf64e343e9287)), closes [vasilistotskas/grooveshop-django-api#709](https://github.com/vasilistotskas/grooveshop-django-api/issues/709) [vasilistotskas/grooveshop-django-api#682](https://github.com/vasilistotskas/grooveshop-django-api/issues/682)
* **builder:** editor save feedback, list limit, clear control, share dialog and dark hero ([#478](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/478)) ([4a0dded](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4a0ddedfb5f5b5092298c60fd5a32bae9c4af4ab)), closes [#448](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/448) [#450](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/450) [#451](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/451) [#468](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/468) [#473](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/473)

## [3.341.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.341.2...v3.341.3) (2026-11-14)


### Bug Fixes

* **blog:** a reply's parent and ancestors are parsed as the public author ([#477](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/477)) ([592b61d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/592b61d1a3c45bba6b93cd33c3998b60611fa191)), closes [grooveshop-django-api#680](https://github.com/grooveshop-django-api/issues/680)

## [3.341.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.341.1...v3.341.2) (2026-11-13)


### Bug Fixes

* **search:** one search per design, the results tab that has results, and a closed request answered 499 ([#476](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/476)) ([c221b0a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c221b0a9d6889b07a053e234511aac23687c1a64))

## [3.341.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.341.0...v3.341.1) (2026-11-13)


### Bug Fixes

* **builder:** editor icons in the server render, block-specific help, a computed accent heading, phone footer bars as drawn ([#475](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/475)) ([3a1f941](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3a1f94125ee673ced170fc2ef704c6c3d267d56e))

# [3.341.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.340.1...v3.341.0) (2026-11-13)


### Features

* **builder:** the home blocks draw the design board's look, and webside's chrome and card follow it ([#474](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/474)) ([2e6775f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2e6775f41d0aa8d9c5b89766bdc3dbc310e59f9b))

## [3.340.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.340.0...v3.340.1) (2026-11-13)


### Bug Fixes

* **builder:** a changed theme can be published from the editor ([#471](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/471)) ([3c63c0b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3c63c0b5948cc9d76c6d04b682a681a6f18b9c28)), closes [#470](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/470) [#470](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/470)

# [3.340.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.339.2...v3.340.0) (2026-11-13)


### Features

* **builder:** a newsletter heading colour, a phone list for articles, one newsletter form a page, gallery and form fixes ([#464](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/464)) ([1d58be0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1d58be0a00b1e8f6765b492afa38faa1da2aac39))

## [3.339.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.339.1...v3.339.2) (2026-11-12)


### Bug Fixes

* **favourites:** every heart shows the shopper's favourite, in both designs ([#459](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/459)) ([0fc5512](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0fc5512d5bf2e630deeb100764f82504e79f1284)), closes [#457](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/457) [#457](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/457)

## [3.339.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.339.0...v3.339.1) (2026-11-12)


### Bug Fixes

* **blog:** an article's comments are in the server HTML, and what else the checks found ([#458](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/458)) ([889598a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/889598aee7ed8c18eb522bfeff0a3ec8ebf9c317)), closes [#452](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/452) [#452](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/452) [#456](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/456)

# [3.339.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.338.0...v3.339.0) (2026-11-12)


### Features

* **webside:** one buy button from the theme, live category menus, two phone columns and a tab bar ([#455](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/455)) ([c6ac50d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c6ac50dc20659ef5bb743aad47a3aba699ece2f4)), closes [#447](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/447)

# [3.338.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.337.2...v3.338.0) (2026-11-12)


### Features

* **builder:** a hero with picture and search, shopping promises, topic tiles, and sections forced light or dark ([#449](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/449)) ([d6ae5d4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d6ae5d4888c6b365f9fc04f8495a70a661e1dab7)), closes [#447](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/447)

## [3.337.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.337.1...v3.337.2) (2026-11-10)


### Bug Fixes

* **product:** no low-stock hint when a product's threshold is 0 ([#444](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/444)) ([4a41552](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4a41552f0185c47321fb651bf84c4e4d587a7396)), closes [#443](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/443)

## [3.337.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.337.0...v3.337.1) (2026-11-10)


### Bug Fixes

* **sitemap:** a sitemap built while a read fails answers 503 and is cached nowhere ([#441](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/441)) ([ef0f3db](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ef0f3db274f181536b2e555c6b2d4e2e96353a8d))

# [3.337.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.336.2...v3.337.0) (2026-11-10)


### Features

* **builder:** page settings panel, and a heading the home page draws as its h1 ([#440](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/440)) ([d9473fc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d9473fc69749dccdde7e20a2baca1fe135f1caae)), closes [#431](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/431)

## [3.336.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.336.1...v3.336.2) (2026-11-09)


### Bug Fixes

* **rich-text:** keep the editor's new tab, open external links per store, FAQ questions at the body's size ([#438](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/438)) ([0e1f7bd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0e1f7bd2dda6479bb3c3453d053b42b9b8cad7a8)), closes [#430](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/430)

## [3.336.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.336.0...v3.336.1) (2026-11-09)


### Bug Fixes

* **ai-ready:** stop advertising empty llms-full.txt and sitemap.md, plain Markdown headers ([#437](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/437)) ([c619592](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c6195928a5c5d126991eb2b18b9bf5693ab40b7e))

# [3.336.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.335.0...v3.336.0) (2026-11-09)


### Features

* **blog:** post author meta, BreadcrumbList and the cover as primary image ([#436](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/436)) ([4cd195e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4cd195e240cb9e61373f3e721087af46a283bc30))

# [3.335.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.334.2...v3.335.0) (2026-11-09)


### Features

* **blog:** one schema.org Person per author, with public profiles ([#435](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/435)) ([30631ab](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/30631ab53bf408526ab40b537b0a6e73375aefc7)), closes [#person](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/person) [#428](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/428)

## [3.334.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.334.1...v3.334.2) (2026-11-09)


### Bug Fixes

* **feeds:** bound the RSS feed's caches, put it under the store purge, add the blog-only feed ([#433](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/433)) ([10ace84](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/10ace8447253ec422f393d9e69f3d7baaa352f29)), closes [#427](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/427)

## [3.334.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.334.0...v3.334.1) (2026-11-08)


### Bug Fixes

* **deps:** node-forge 1.4.1+, esbuild 0.28.1+ and glob 14.0.2+ for 14 advisories ([#425](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/425)) ([2b74bb2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2b74bb22711d1f97eda8423c9ba1b644903ea330)), closes [PKCS#1](https://github.com/PKCS/issues/1)

# [3.334.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.333.0...v3.334.0) (2026-11-08)


### Features

* **order:** show the name an order line was sold under ([#424](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/424)) ([09f12c0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/09f12c04c8cdcd5bb422b2f8fbd79fe483c5ca5c))

# [3.333.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.332.2...v3.333.0) (2026-11-08)


### Features

* **auth:** nuxt-auth-utils 0.6, sessions sealed from NUXT_APP_SECRET ([#422](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/422)) ([26cb4fd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/26cb4fd50f8b7d587c75b00b37dcd15dea454c81))

## [3.332.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.332.1...v3.332.2) (2026-11-07)


### Bug Fixes

* **checkout:** find pickup points near a typed address, and let "My location" replace the search ([#423](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/423)) ([26f7103](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/26f7103f004b613775031b418dc44d3c406a3098))

## [3.332.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.332.0...v3.332.1) (2026-11-07)


### Bug Fixes

* **deps:** Node 26 LTS, pnpm 12.18, Nuxt 4.6.4 and current tooling ([#421](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/421)) ([3826cfc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3826cfc9f5269a21c0a29ea2313162c4292e477c))

# [3.332.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.331.0...v3.332.0) (2026-11-07)


### Features

* **checkout:** search the ACS pickup points and find the nearest to the shopper ([#420](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/420)) ([90afbe3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/90afbe33a47e5bc427bd724f1b57ecf689ceed4f))

# [3.331.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.330.6...v3.331.0) (2026-11-07)


### Features

* **builder:** image blocks read media references, old URLs through one adapter ([#410](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/410)) ([55fd212](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/55fd2121fb90c534232763f2f75d1bf8cf9fd65a))

## [3.330.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.330.5...v3.330.6) (2026-11-07)


### Bug Fixes

* **websocket:** take the server's pong, and count rate limits per window ([#418](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/418)) ([75a7968](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/75a7968c5bfb18f765043688ab865d1eaceb7e81)), closes [#516](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/516) [#414](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/414)

## [3.330.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.330.4...v3.330.5) (2026-11-07)


### Bug Fixes

* **lint:** check Tailwind classes in templates ([#417](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/417)) ([43c61f3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/43c61f324e105c11dcfac7e5d87d2307d634be0d))

## [3.330.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.330.3...v3.330.4) (2026-11-07)


### Bug Fixes

* **privacy:** stop treating ?export= as a secret ([#416](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/416)) ([e92d4ff](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e92d4ff437991c28dc06ab313d03ad757b37a2b4))

## [3.330.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.330.2...v3.330.3) (2026-11-07)


### Bug Fixes

* **account:** say why a data export could not be downloaded, drop the public path ([#413](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/413)) ([c0a1d45](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c0a1d45202b4913b81aee95c93da0232f71f7d7b))

## [3.330.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.330.1...v3.330.2) (2026-11-07)


### Bug Fixes

* **account:** download a data export through the shopper's session ([#412](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/412)) ([867f4cd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/867f4cd0bcc7c96dadeb001d7c466b42fb4e2e20))

## [3.330.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.330.0...v3.330.1) (2026-11-07)


### Bug Fixes

* **privacy:** contact and store nothing optional before consent ([#411](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/411)) ([293257e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/293257e67c70462602e0cd344d9db0b2e9cd9cc3))

# [3.330.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.329.1...v3.330.0) (2026-11-06)


### Features

* **builder:** a band has one heading ([#405](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/405)) ([cb2f53a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cb2f53ab8bc5d24eeb2a2adf36b438a9320c9fda))

## [3.329.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.329.0...v3.329.1) (2026-11-06)


### Bug Fixes

* **csp:** Nuxt DevTools can connect on a store host, and a redundant DNS hint goes ([#409](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/409)) ([62a1173](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/62a11730827c5ad12aeff07cb257fac986496f2f))

# [3.329.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.328.1...v3.329.0) (2026-11-06)


### Features

* **builder:** the media library in the editor, and the resolver reads media ([#408](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/408)) ([13783cd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/13783cd760a8cf007de59dbe3a6ae903912a465d))

## [3.328.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.328.0...v3.328.1) (2026-11-06)


### Bug Fixes

* **checkout:** a success page with no readable order shows the error page ([#407](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/407)) ([ab01c51](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ab01c51d4565195a6cef96864fa9ea6448e94d49))

# [3.328.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.327.1...v3.328.0) (2026-11-06)


### Features

* **builder:** webside's bands of products draw webside's own card ([#404](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/404)) ([7163578](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7163578c97c58bcc4b46c8da8429ce998a7f6d47))

## [3.327.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.327.0...v3.327.1) (2026-11-06)


### Bug Fixes

* **pricing:** webside's product card states the prior price of a reduction ([#406](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/406)) ([d05a503](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d05a503b22787ae43df4129df241b67fc588f1a2))

# [3.327.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.326.2...v3.327.0) (2026-11-06)


### Features

* **builder:** a block upgrade moves a setting's translations with it ([#402](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/402)) ([9a4e562](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9a4e56226bbc1b102fe34b72038212e81567142d))

## [3.326.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.326.1...v3.326.2) (2026-11-06)


### Bug Fixes

* **privacy:** no tracker sees an address that holds a secret ([#403](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/403)) ([fb67279](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fb67279f5a115bf760ea246a7aa1ad7721ada4cc))

## [3.326.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.326.0...v3.326.1) (2026-11-06)


### Bug Fixes

* **analytics:** withdrawing consent stops trackers, and new services ask again ([#400](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/400)) ([ff37136](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ff371362e0880db55506d8cb1a270970c7b0fd49))

# [3.326.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.325.4...v3.326.0) (2026-11-06)


### Features

* **analytics:** Microsoft Clarity, per store and behind consent ([#398](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/398)) ([d4cb8d4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d4cb8d4d00618154062e8c2eb2438aec6820a1a0))

## [3.325.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.325.3...v3.325.4) (2026-11-06)


### Bug Fixes

* **openapi:** stop requiring the Tenant theme fields ([#397](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/397)) ([6ce3bc9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6ce3bc91a5e6f72842dafed0962f2c0f9a34fdd4))

## [3.325.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.325.2...v3.325.3) (2026-11-05)


### Bug Fixes

* **blog:** drop a load-more read when its band leaves the page ([#396](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/396)) ([dff9c15](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/dff9c15f03576480912311546ed2889f8f3d0764))

## [3.325.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.325.1...v3.325.2) (2026-11-05)


### Bug Fixes

* **blog:** drop a stale page, keep focus, and draw webside's own button ([#395](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/395)) ([2da4c2b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2da4c2b86e53b499fe539aa82cc80433c82ff4d8))

## [3.325.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.325.0...v3.325.1) (2026-11-05)


### Bug Fixes

* **blog:** let a list band load more of its own posts ([#394](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/394)) ([bd64079](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bd6407956230dc3d837218603febeb4a12adcfc2))

# [3.325.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.324.0...v3.325.0) (2026-11-05)


### Features

* **theme:** read a store's look only from its theme document ([#393](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/393)) ([a281504](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a281504f02bdc178d00072b4922a709cb13d5f8d))

# [3.324.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.323.5...v3.324.0) (2026-11-05)


### Features

* **theme:** draw every page from the store's published theme ([#392](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/392)) ([5d9dbb9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5d9dbb97c6544d1fdf6331d8c2ebfe56d9c163b6)), closes [#nuxt-ui-colors](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/nuxt-ui-colors)

## [3.323.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.323.4...v3.323.5) (2026-11-05)


### Bug Fixes

* **auth:** generate the allauth schemas from Django's document ([#385](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/385)) ([b4c6be4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b4c6be4faf86289da6f4da84de24e5b2acbfaaea)), closes [#459](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/459)

## [3.323.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.323.3...v3.323.4) (2026-11-05)


### Bug Fixes

* **loyalty:** show the points Django works out, not a copy of its rule ([#391](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/391)) ([9f94c12](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9f94c12133cbfdfcd5842e0aca59b444121b51b0))

## [3.323.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.323.2...v3.323.3) (2026-11-05)


### Bug Fixes

* **openapi:** read the builder's refusals and staff roles from the schema ([#389](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/389)) ([f9afcab](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f9afcabde9b38eb6dd5e8d4bf2353be4dbb2d799))

## [3.323.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.323.1...v3.323.2) (2026-11-04)


### Bug Fixes

* **builder:** keep a change no save took, whatever stopped the save ([#388](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/388)) ([c3a7b40](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c3a7b408bb0872bbc80a7a63eb74afdbf8484552))

## [3.323.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.323.0...v3.323.1) (2026-11-04)


### Bug Fixes

* correct the Google sign-in CSP and webside's blank email icon ([#386](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/386)) ([12f5458](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/12f54589a3b82b2256a7f7433224d8d35ee4b6c6))

# [3.323.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.322.2...v3.323.0) (2026-11-04)


### Features

* **categories:** the home tile uses the store's image alt text ([#387](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/387)) ([2900eda](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2900edab4a7803afb6a9d0e6f06b30f2bce85042))

## [3.322.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.322.1...v3.322.2) (2026-11-04)


### Bug Fixes

* **openapi:** stop declaring the image title ([#384](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/384)) ([85251d8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/85251d83c4b7337c90f53d879d58146a1ef0c6f4))

## [3.322.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.322.0...v3.322.1) (2026-11-04)


### Performance Improvements

* **build:** load the route's boot modules and shared lazy code as two chunks ([264b7ca](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/264b7cad1c8b5d3fff5e907e495a8f7988582cda))

# [3.322.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.321.0...v3.322.0) (2026-11-04)


### Features

* **seo:** identifiers, Bing verification, category text and IndexNow key ([#380](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/380)) ([b782b75](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b782b75b1e88316f52b51bdda7784267bd69ae46))

# [3.321.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.320.0...v3.321.0) (2026-11-03)


### Features

* **seo:** product specs, variants and FAQ in the structured data ([#379](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/379)) ([a349789](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a349789a1900d97eb38d59fae6c194409816559a)), closes [unjs/unhead#1034](https://github.com/unjs/unhead/issues/1034)

# [3.320.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.319.3...v3.320.0) (2026-11-03)


### Features

* **product:** alt text per product photograph ([#377](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/377)) ([91be5a6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/91be5a6d5814d313282e5153f6a70d3266bb51ab))

## [3.319.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.319.2...v3.319.3) (2026-11-03)


### Bug Fixes

* **seo:** one Organization node with every social profile ([#378](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/378)) ([cd8babe](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cd8babe68e19d2c6433ad3f6d90d254265b4c6b9)), closes [unjs/unhead#1034](https://github.com/unjs/unhead/issues/1034)

## [3.319.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.319.1...v3.319.2) (2026-11-03)


### Bug Fixes

* **seo:** category trail, primary image, X cards and page headings ([#376](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/376)) ([d887703](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d887703c550cc72d877735283601939bb32a1518))

## [3.319.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.319.0...v3.319.1) (2026-11-03)


### Bug Fixes

* **product:** render the specifications in the page HTML ([#375](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/375)) ([58bdd35](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/58bdd35d9566e5b87848098b49881da2ed90c263))

# [3.319.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.318.1...v3.319.0) (2026-11-03)


### Features

* **webside:** let visitors attach files to webside's contact form ([#370](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/370)) ([1e75be5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1e75be513b67bfaaec0e3b455e162c48b3e33380))

## [3.318.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.318.0...v3.318.1) (2026-11-03)


### Bug Fixes

* **webside:** honour tier multipliers and the welcome bonus on webside's loyalty surfaces ([#371](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/371)) ([df62acf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/df62acf9891803b9bed7f17f183472b46eb80017))

# [3.318.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.317.0...v3.318.0) (2026-11-03)


### Features

* **builder:** edit the store theme in the editor ([#374](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/374)) ([5ce446f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5ce446f5d7596f3da9ba33a47ec65c08282cd979))

# [3.317.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.316.0...v3.317.0) (2026-11-03)


### Features

* **webside:** promise same-day dispatch on webside's product page ([#369](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/369)) ([ec19e1e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ec19e1e743a0b6db92a1358e0f2e2399d318a156))

# [3.316.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.315.0...v3.316.0) (2026-11-03)


### Features

* **webside:** draw the store's sign-in photo beside webside's sign-in pages ([#360](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/360)) ([e5d01e4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e5d01e47d17b7fa78029c8ec2a9ce2a3729c4d34))

# [3.315.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.314.0...v3.315.0) (2026-11-03)


### Features

* **builder:** state the caps of the data settings in the catalogue, and read the lists at once ([#373](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/373)) ([eaeb116](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/eaeb11618931abc5df2ebbd67648ff7bd8944c0d))

# [3.314.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.313.0...v3.314.0) (2026-11-03)


### Features

* **builder:** seed an existing store's theme from what it renders today ([#363](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/363)) ([12c8c6a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/12c8c6a2b3ed583191f3a521e43703b66207ccb5))

# [3.313.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.312.0...v3.313.0) (2026-11-03)


### Features

* **builder:** move the hero's product chips onto the data settings ([#372](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/372)) ([e59afa9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e59afa99b044ab59437e9a8ee6c36bec78cdac78))
* **builder:** move the product categories and the offers onto the data settings ([#368](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/368)) ([fc27345](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fc2734573d0f43c5572d8c15146fd4eb2e5d5ea8))
* **webside:** show the store's contact details and opening hours on its contact page ([#359](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/359)) ([db2d1f0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/db2d1f01149eea351d7e3565befe4eb4d485cb43))

# [3.312.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.311.0...v3.312.0) (2026-11-03)


### Features

* **builder:** move the blog bands onto the data settings ([#367](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/367)) ([b851661](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b851661950bee76f5407a8cc1b3bb3ff1b7a762c))

# [3.311.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.310.0...v3.311.0) (2026-11-03)


### Features

* **webside:** draw the announcement bar in webside's own header ([#358](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/358)) ([6facbfd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6facbfd1ab8638f4d9cb53ef65f4090706a878db))

# [3.310.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.309.0...v3.310.0) (2026-11-03)


### Bug Fixes

* **settings:** read the typed scalar public settings instead of parsing strings ([#365](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/365)) ([a1a7355](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a1a7355490ae671f9902518292b5eb479d233132))


### Features

* **builder:** move the product rails onto the data settings ([#366](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/366)) ([9ccc306](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9ccc30638208682532ed2e369c1950a7f8a764ff))

# [3.309.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.308.0...v3.309.0) (2026-11-03)


### Features

* **builder:** edit the list and record settings of a block in the editor ([#364](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/364)) ([b10325c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b10325c58e58b6b17e71d35b7c25dc4b53e55027))

# [3.308.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.307.1...v3.308.0) (2026-11-03)


### Features

* **builder:** each design's theme defaults, and contrast rules for what it paints ([#362](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/362)) ([a10398c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a10398c5fbf97d0d40785be2d091c637df0839a4))

## [3.307.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.307.0...v3.307.1) (2026-11-03)


### Bug Fixes

* **test:** boot Nuxt once per run, in a build folder of its own ([#357](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/357)) ([25654d3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/25654d3d0bce216e76e337b4cf4f9298b1237c28)), closes [nuxt/fonts#962](https://github.com/nuxt/fonts/issues/962)

# [3.307.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.306.0...v3.307.0) (2026-11-03)


### Features

* **builder:** read a page's data on every request, apart from its cached document ([#361](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/361)) ([8a06364](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8a063641c90b8aba645617a64b6683937f6a2860))

# [3.306.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.305.0...v3.306.0) (2026-11-03)


### Features

* **builder:** read and apply the data settings of a page ([#350](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/350)) ([42bbf86](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/42bbf86606cdcc7c3cbb9e0e224b626e92b97cce))

# [3.305.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.304.0...v3.305.0) (2026-11-03)


### Features

* **builder:** OKLCH colour maths and the theme scales ([#356](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/356)) ([57457c9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/57457c92248dac5373723f9051b65af39643a2fd))

# [3.304.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.303.1...v3.304.0) (2026-11-03)


### Features

* **builder:** declare which designs draw a block or page type; serve each design its own catalogue ([#355](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/355)) ([1638dbd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1638dbd0908efa9811a5e2f00250c8c2ecd16690))

## [3.303.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.303.0...v3.303.1) (2026-11-03)


### Bug Fixes

* **builder:** gate the search bar on the catalogue; correct the webside registry comment ([#354](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/354)) ([054ac35](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/054ac350176484605528bff114f08d961bd98e9d))

# [3.303.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.302.0...v3.303.0) (2026-11-03)


### Features

* **builder:** a restore conflict opens the conflict dialog; show which version a restore put back ([#353](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/353)) ([12266df](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/12266df8e29cf82561cd9d46d1e6ad0f893038e5))

# [3.302.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.301.1...v3.302.0) (2026-11-03)


### Features

* **builder:** the theme document and its contrast rules in the catalogue ([#349](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/349)) ([c1dde62](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c1dde62ac0005db1d3b839a0356f5675b9356753))

## [3.301.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.301.0...v3.301.1) (2026-11-03)


### Bug Fixes

* **webside:** stop the page scrolling sideways on a phone when a section scrolls a rail ([#346](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/346)) ([9dbc421](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9dbc42176d21d2006ec1fba775b73bce8cf9acd0))

# [3.301.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.300.1...v3.301.0) (2026-11-03)


### Features

* **builder:** add ref and query data settings to the block catalogue ([#348](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/348)) ([4d231b2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4d231b2c5492c0c4755a895ffced18009c975539))

## [3.300.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.300.0...v3.300.1) (2026-11-03)


### Bug Fixes

* **builder:** accept the restore version kind, read problems with the generated schemas ([#347](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/347)) ([acedadf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/acedadff8925c24b09806a63666a581271d3f3b3)), closes [#442](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/442)

# [3.300.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.299.0...v3.300.0) (2026-11-03)


### Features

* **builder:** share a preview of unsaved page changes by link ([#343](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/343)) ([2dbd3c8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2dbd3c83c356c5cd2e5129d4a194f94d920c5c84))

# [3.299.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.298.0...v3.299.0) (2026-11-03)


### Features

* **builder:** publish and schedule from the editor ([#345](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/345)) ([6c8dfdf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6c8dfdf2132ce54175b7749af4aecc6698d8f1f5)), closes [#446](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/446)

# [3.298.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.297.0...v3.298.0) (2026-11-03)


### Features

* **builder:** presence notice when someone else edits the same page ([#344](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/344)) ([daba5a5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/daba5a53c5ac8d4fceb25acdca58b20117cb2249))

# [3.297.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.296.0...v3.297.0) (2026-11-03)


### Features

* **builder:** translate a page into every language the store serves ([#342](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/342)) ([edf5fdd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/edf5fdde2e44f5d32ffd5a4e139df8ca7393c132))

# [3.296.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.295.0...v3.296.0) (2026-11-03)


### Features

* **builder:** version history in the page editor ([#341](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/341)) ([0a1ccf9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0a1ccf993e059ba8cad75118d1518adb18a4a3b1))

# [3.295.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.294.0...v3.295.0) (2026-11-02)


### Features

* **builder:** edit rich text settings in the page editor ([#339](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/339)) ([24a78ea](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/24a78ea05644b48a81d21a44b1dbe936caae3bd6))

# [3.294.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.293.0...v3.294.0) (2026-11-02)


### Features

* **builder:** offer to turn on the feature a refused section needs ([#340](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/340)) ([4ec1458](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4ec1458bbe2dac52f12872939b1d269a6d5bb488))

# [3.293.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.292.0...v3.293.0) (2026-11-02)


### Features

* **builder:** pick the record a link or a setting points at by its name ([#338](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/338)) ([9f1432d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9f1432d3104176709bb88734aa9562b3db971cda))

# [3.292.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.291.0...v3.292.0) (2026-11-02)


### Features

* **builder:** reorder sections and blocks by dragging them in the outline ([#337](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/337)) ([f608afc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f608afccc3add66c4bdd7b4e859a261b43fa7bd1))

# [3.291.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.290.0...v3.291.0) (2026-11-02)


### Features

* **builder:** add a section from the live preview, between any two ([#336](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/336)) ([6c4d7bc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6c4d7bc0eb95134662d45dd6ae1dfc032a11d46c))

# [3.290.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.289.1...v3.290.0) (2026-11-02)


### Features

* **builder:** add sections and blocks from a library of presets ([#335](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/335)) ([8ea722c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8ea722cc64779053dff778b09d7eb4b061262829))

## [3.289.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.289.0...v3.289.1) (2026-11-02)


### Bug Fixes

* **builder:** bring a selected section into the preview under the store's pinned header ([#334](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/334)) ([d944689](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d944689d25a386f1160654bcba276c4bae2ebb7b))

# [3.289.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.288.0...v3.289.0) (2026-11-02)


### Features

* **builder:** select and change a section in the live preview ([#333](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/333)) ([df68e29](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/df68e29e604a383131e6a4c330cd907b673a8a90))

# [3.288.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.287.0...v3.288.0) (2026-11-02)


### Features

* **builder:** draw every change in a live preview of the store's real page ([#332](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/332)) ([c44e09c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c44e09cfb7a53ccb4ca4f27064c529761ceedc35))

# [3.287.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.286.0...v3.287.0) (2026-11-02)


### Features

* **builder:** let the store frame the editor's preview of a page, for staff only ([#331](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/331)) ([39a6fcf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/39a6fcfa180496fd622b81f7c85285205eda7a5c))

# [3.286.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.285.0...v3.286.0) (2026-11-02)


### Features

* **builder:** change a section's settings in the editor, from its block's schema ([#330](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/330)) ([a881e92](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a881e9203051c269972e60b79bfd5dabf7b58653))

# [3.285.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.284.0...v3.285.0) (2026-11-02)


### Features

* **builder:** change a page's sections in the editor, with autosave and undo ([#329](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/329)) ([5f672eb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5f672eb0661d83399850d036d86305d723583b98))

# [3.284.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.283.1...v3.284.0) (2026-11-02)


### Features

* **builder:** open pages in the editor with their section groups and outline ([#326](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/326)) ([265c595](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/265c5951ed5b17b3e1a6f12dfcda98065632306e))

## [3.283.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.283.0...v3.283.1) (2026-11-02)


### Bug Fixes

* **api:** regenerate the client from Django v3.192.0, without page_config ([#328](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/328)) ([736ad5b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/736ad5b789bc408c55cf2f4025e95ba791a59872))

# [3.283.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.282.1...v3.283.0) (2026-11-02)


### Features

* **builder:** drop the legacy converter and list root link settings in the catalogue ([#324](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/324)) ([56fb1b3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/56fb1b34dc157e73b08cdc38bd92443c576114be))

## [3.282.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.282.0...v3.282.1) (2026-11-02)


### Performance Improvements

* **overlays:** stop modal dialogs restyling the whole page on open ([#310](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/310)) ([dde6f70](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/dde6f70b9f3e774ba011d394831f1443e0f284fb)), closes [unovue/reka-ui#3070](https://github.com/unovue/reka-ui/issues/3070)

# [3.282.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.281.0...v3.282.0) (2026-11-02)


### Features

* **builder:** links name a record or a fixed route, resolved when a page is read ([#322](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/322)) ([31adfae](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/31adfae6312b9ab80257fa928577af02b57acebd))

# [3.281.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.280.2...v3.281.0) (2026-11-01)


### Features

* **builder:** render pages and menus from the builder ([#319](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/319)) ([8eefc0f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8eefc0f3bad4db9f9e8b99c342943c348753b0cd))

## [3.280.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.280.1...v3.280.2) (2026-11-01)


### Bug Fixes

* **builder:** make the converter refuse a translation it would lose ([#321](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/321)) ([5e1c874](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5e1c874b9d0ea530bcaa1388ce9be8b06ff04b85))

## [3.280.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.280.0...v3.280.1) (2026-11-01)


### Performance Improvements

* **analytics:** opt the Meta pixel out of its automatic click tracking ([#312](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/312)) ([4951516](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/49515163edcda208abcccd6121e79bb8fd9f0689))

# [3.280.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.279.1...v3.280.0) (2026-11-01)


### Features

* **builder:** port the page sections and menus to builder blocks, with the legacy converter ([#314](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/314)) ([4c5f30e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4c5f30eb1f3e5ea0d880df4a358089922677c852))

## [3.279.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.279.0...v3.279.1) (2026-11-01)


### Bug Fixes

* **builder:** send the staff token as StaffBearer ([#311](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/311)) ([05a1676](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/05a16760735b2652482c993dbf783d408d643390))
* **maps:** read the maps host under the env name Nuxt overrides it from ([#313](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/313)) ([d612ea8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d612ea8c8f70b411bed11f372390183e9db85762)), closes [#126](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/126)

# [3.279.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.278.1...v3.279.0) (2026-11-01)


### Features

* **builder:** add the page builder's block catalogue ([#307](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/307)) ([4bc69bb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4bc69bbd46cb9e25c8404120d561e3cb438ea62c))
* **builder:** sign staff in to the page builder on the store host ([#308](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/308)) ([7983e15](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7983e15d954c754a9b051246642010275768ea7b))
* **maps:** MapLibre on the self-hosted Protomaps basemap ([#309](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/309)) ([bed5457](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bed54578191bd39f4968dbdc5bb5e8831541b143))


### Performance Improvements

* **consent:** update Google consent after the banner's tap is painted ([#306](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/306)) ([7ba6dcb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7ba6dcbf26ea42d82bd7f9c9e48deb8f2f6db743))

## [3.278.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.278.0...v3.278.1) (2026-11-01)


### Bug Fixes

* **api:** stop requiring imageSizeKb on product images ([#305](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/305)) ([0ea9bc6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0ea9bc66883616c8358249af981c8d710d365497))

# [3.278.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.277.0...v3.278.0) (2026-11-01)


### Features

* **account:** let customers turn store marketing emails back on ([#304](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/304)) ([7db3ead](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7db3eadd914163c679f28655717ca7a19ddcd2f5))

# [3.277.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.276.2...v3.277.0) (2026-11-01)


### Features

* **email:** add the marketing-email unsubscribe confirm page ([#303](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/303)) ([5ca0572](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5ca0572a89120eb401bf57e08fcd015d3e0f5bb4))

## [3.276.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.276.1...v3.276.2) (2026-10-31)


### Performance Improvements

* load overlays on first use, one vueuse, modern images, no public source maps ([#302](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/302)) ([1046b32](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1046b321435c864c12adb9d6fa3121e6a5d3adad))

## [3.276.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.276.0...v3.276.1) (2026-10-31)


### Bug Fixes

* **a11y:** footer headings, empty rich-text links and accessible names ([#301](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/301)) ([402ffb2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/402ffb2ae0c798caa667a946c757c5ac71b013a9))

# [3.276.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.275.0...v3.276.0) (2026-10-31)


### Features

* **scripts:** warm the build's /_nuxt files at the edge after a deploy ([#300](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/300)) ([ea23127](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ea23127d97cf9ad6597d2934e2ef8690484c962a))

# [3.275.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.274.6...v3.275.0) (2026-10-31)


### Features

* **newsletter:** show when the account is already subscribed ([#299](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/299)) ([96f22e2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/96f22e2f101fc2e9c14cf26d7e94f696f24b6a0d))

## [3.274.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.274.5...v3.274.6) (2026-10-31)


### Bug Fixes

* **footer:** give the newsletter its own band on the footer grid ([#298](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/298)) ([d2ca4ef](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d2ca4ef9a303f6283e7030b1cb246639a55a7d39))

## [3.274.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.274.4...v3.274.5) (2026-10-31)


### Bug Fixes

* **security:** resolve the open CodeQL sanitization findings ([#296](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/296)) ([a35cfa8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a35cfa8aff88b7c48e7f3f288b82a263a3f9ab5e))

## [3.274.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.274.3...v3.274.4) (2026-10-31)


### Performance Improvements

* **cache:** compress cached pages and handlers in Redis ([#294](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/294)) ([498d5f1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/498d5f159682335780ebbfe450fc142ad86a484d))

## [3.274.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.274.2...v3.274.3) (2026-10-31)


### Bug Fixes

* **storefront:** redirect a stale slug's markdown twin cleanly ([#293](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/293)) ([d2942ed](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d2942edcd8437181fe0dbbc52bec10de48876aba))

## [3.274.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.274.1...v3.274.2) (2026-10-31)


### Bug Fixes

* **storefront:** redirect a stale slug to the canonical URL ([#292](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/292)) ([742e142](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/742e142e3939b1779ebd99c3be0e96302b04636b))

## [3.274.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.274.0...v3.274.1) (2026-10-31)


### Bug Fixes

* **storefront:** site scan findings: CSP image handler, lighter blog lists, accessibility, image quality and blog layout bands ([#291](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/291)) ([e7c52f1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e7c52f1eeb7c08c334c73f80771281ab73e84b68)), closes [hi#priority](https://github.com/hi/issues/priority) [#32](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/32) [#x20](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/x20)

# [3.274.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.273.0...v3.274.0) (2026-10-30)


### Features

* **cart:** instant cart feedback, purchase assurances, official Google sign-in and webside footer and newsletter ([#290](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/290)) ([69d782c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/69d782c03a35905b26f1d6103128b6645caf2687)), closes [#write-review](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/write-review) [#write-review](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/write-review)

# [3.273.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.272.3...v3.273.0) (2026-10-30)


### Features

* **alerts:** confirm a guest's product alert from its email ([#288](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/288)) ([051e6bc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/051e6bc7571a9738d1d9da658e275a0f93f8f2ac))

## [3.272.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.272.2...v3.272.3) (2026-10-30)


### Bug Fixes

* **api:** read product category as nullable and loyalty tiers as a list ([#287](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/287)) ([218cd92](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/218cd92d196c684c773eafdf785b6b05fb58f4e3))

## [3.272.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.272.1...v3.272.2) (2026-10-30)


### Bug Fixes

* **tenant:** resolve the store once per request and never for a probe ([#286](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/286)) ([02f58ba](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/02f58ba566a0f02a509d0b3f22d2c695a2565e61))

## [3.272.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.272.0...v3.272.1) (2026-10-30)


### Performance Improvements

* **storefront:** load hero chips and cart points in one request each ([#285](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/285)) ([4f5200a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4f5200af266357003010bb6a50f22c9cc73cae7d))

# [3.272.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.271.3...v3.272.0) (2026-10-29)


### Features

* **products:** read the product list as ProductCard ([#284](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/284)) ([4f319e4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4f319e4ccb96cff6ce4848911bda253bf2b19f9b))

## [3.271.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.271.2...v3.271.3) (2026-10-29)


### Performance Improvements

* **pages:** start independent requests together and skip the ones a page never draws ([#283](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/283)) ([2d915b3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2d915b3f9f0f7cdb5cdc8c1f18655f593694900b))

## [3.271.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.271.1...v3.271.2) (2026-10-29)


### Performance Improvements

* **products:** render a product listing from one search ([#282](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/282)) ([307037a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/307037a9d102f4860754241941c199e6c5c7ee57)), closes [#356](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/356)

## [3.271.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.271.0...v3.271.1) (2026-10-29)


### Bug Fixes

* **products:** keep the filter sidebar's counts and slider clear of its scrollbar ([#281](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/281)) ([acf96b6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/acf96b6ee7d8b6f8249925d8ddadd51957271ebc))

# [3.271.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.270.2...v3.271.0) (2026-10-29)


### Features

* **webside:** drop the sidebar's own product search box ([#279](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/279)) ([535edd5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/535edd5cc8093492a26a88a2846fd365a6498438))

## [3.270.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.270.1...v3.270.2) (2026-10-29)


### Bug Fixes

* **cart:** one free-shipping line, from the cart's own progress ([#278](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/278)) ([b0722a4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b0722a4efac763ff844f2511123eb9c178355012))

## [3.270.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.270.0...v3.270.1) (2026-10-28)


### Bug Fixes

* **webside:** filter switches read their state, assistant cards follow the text that introduces them ([#277](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/277)) ([50304cd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/50304cded36a67ac664681ded15ae5fe91fb6407))

# [3.270.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.269.0...v3.270.0) (2026-10-28)


### Features

* **webside:** ask for cookie consent only where a store uses an optional service ([#276](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/276)) ([4fc4f2f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4fc4f2f282bca782532c0d19e085b2baff752423))
* **webside:** assistant product cards, cart quantity and reward teasers ([#274](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/274)) ([22ed96b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/22ed96b504a93b584bb5631f4e0caaf9ae2860bc))
* **webside:** brand, in-stock and on-offer filters in webside's product list ([#273](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/273)) ([b61608f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b61608f02d846dd4f27ae19543f75e11f5885a58))
* **webside:** the unified Security page in webside's own design ([#275](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/275)) ([ebcf481](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ebcf4814f81c5fabfe96c2a4f323e52578562563))

# [3.269.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.268.0...v3.269.0) (2026-10-28)


### Features

* **texts:** show a store's edited texts on its pages ([#268](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/268)) ([a99dd83](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a99dd839dcfb8c10c401cf2b63e1808ecddbd7da)), closes [#341](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/341)

# [3.268.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.267.2...v3.268.0) (2026-10-28)


### Features

* **texts:** answer the text catalogue per store with only what its design renders ([#266](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/266)) ([a6acacc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a6acacc5ecc4e1a803066b26429ee69c2241bc41))

## [3.267.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.267.1...v3.267.2) (2026-10-28)


### Performance Improvements

* **webside:** load the blog LCP image first and the post banner as WebP ([#267](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/267)) ([a7616c8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a7616c861ab04287bb3b49a5794059bd46135ec6))

## [3.267.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.267.0...v3.267.1) (2026-10-28)


### Bug Fixes

* **dev:** stop the dev server running out of memory on its type check ([#265](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/265)) ([35ea804](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/35ea80460c98956c94f010e977d5d13d50a0830e))

# [3.267.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.266.5...v3.267.0) (2026-10-28)


### Features

* **texts:** serve a catalogue of the editable texts and validate store-written ones ([#264](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/264)) ([471e8e7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/471e8e754c68aa262bf49ec3d3769a4b425ae722))

## [3.266.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.266.4...v3.266.5) (2026-10-28)


### Bug Fixes

* **footer:** a store without the cart names no way to pay or carrier ([#263](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/263)) ([27cc197](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/27cc19758c970d6099e46f4ab7ccc36f3ff07d4d))

## [3.266.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.266.3...v3.266.4) (2026-10-28)


### Bug Fixes

* **chat:** ask the assistant in the page's language and land a claimed cart in it ([#262](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/262)) ([7c668e8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7c668e8affdd4c4ca4e27874a9ef5ae174bb5979))

## [3.266.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.266.2...v3.266.3) (2026-10-27)


### Bug Fixes

* **features:** a store without the cart shows no buying controls; gift-card links follow the gated-routes table ([#260](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/260)) ([6415228](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/641522813bfe29e5a1c7f5ed00489c59c0fa9a6d)), closes [#258](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/258)

## [3.266.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.266.1...v3.266.2) (2026-10-27)


### Bug Fixes

* **openapi:** the store preferences no longer carry the cart and the catalogue ([#261](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/261)) ([2caae8a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2caae8ae67a10bdb26038c6715e2fc308d499944)), closes [#340](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/340) [#257](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/257)

## [3.266.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.266.0...v3.266.1) (2026-10-27)


### Bug Fixes

* **deps:** nuxt 4.6.3 and module patches ([#259](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/259)) ([a29fd73](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a29fd7328c7f60e5799ef67efabc8aa917c2731c))

# [3.266.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.265.9...v3.266.0) (2026-10-27)


### Features

* **features:** read the cart and the catalogue as store features and gate their requests ([#257](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/257)) ([44eac33](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/44eac339140755e20872db7521cceed1758cdfb2)), closes [#337](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/337)

## [3.265.9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.265.8...v3.265.9) (2026-10-27)


### Bug Fixes

* **auth:** keep every /api answer out of the browser's HTTP cache ([#256](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/256)) ([373febd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/373febdeb14134f54243f37ed1968481bcad0e38))

## [3.265.8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.265.7...v3.265.8) (2026-10-27)


### Bug Fixes

* **seo:** type the store's Organization node by what the store is ([#255](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/255)) ([b4dd36f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b4dd36f24a463c6a5eb80159a536884652ddc5d2))

## [3.265.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.265.6...v3.265.7) (2026-10-27)


### Bug Fixes

* **i18n:** composables read the global composer, not the caller's ([#254](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/254)) ([d9e29e1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d9e29e11265ecb8e1e4c2bcad76322cbca197fb5))

## [3.265.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.265.5...v3.265.6) (2026-10-27)


### Performance Improvements

* **reviews:** draw the read-only star row without an input ([#253](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/253)) ([5c3d7e4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5c3d7e4245d44fa30107c220eab960107d1f91ab))

## [3.265.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.265.4...v3.265.5) (2026-10-27)


### Bug Fixes

* **openapi:** the order request requires the terms consent ([#252](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/252)) ([f399cfc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f399cfc9778b70c51203a6047745d85afb972fd8))

## [3.265.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.265.3...v3.265.4) (2026-10-27)


### Bug Fixes

* **checkout:** answer the order request after the await; the webside tree fetches nothing ([#251](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/251)) ([31fb73c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/31fb73c74eee43bfc2ce7fe3125c27050132ff19))
* **products:** one implementation of listing, search, product and blog for both trees ([#250](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/250)) ([c152e16](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c152e1630a59731bfad2acd10de162669628a0b8))

## [3.265.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.265.2...v3.265.3) (2026-10-27)


### Bug Fixes

* **account:** one implementation of orders, favourites, checkout codes and forms for both trees ([#249](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/249)) ([9e55609](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9e556093dfbffc332024771272c873ecb4fb8c55))

## [3.265.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.265.1...v3.265.2) (2026-10-26)


### Bug Fixes

* **account:** one implementation of sign-in, 2FA and account security for both trees ([#248](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/248)) ([5b83618](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5b83618f88dec20426a1ba2029d282653175fe5b))

## [3.265.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.265.0...v3.265.1) (2026-10-26)


### Bug Fixes

* **account:** one implementation of the account forms for both trees ([#247](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/247)) ([547758f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/547758f0fa16cfbcfcf74d8cdc63e576abc2545a))

# [3.265.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.264.0...v3.265.0) (2026-10-26)


### Features

* **products:** filter search, expand/collapse all and a way back to all products ([#245](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/245)) ([75b385a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/75b385ae432c64b9feec6dc58724f344bfdc0c79))

# [3.264.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.263.1...v3.264.0) (2026-10-26)


### Features

* **checkout:** send the shopper's terms consent with the order ([#244](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/244)) ([7c0e278](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7c0e278f74afecedd6b5b2cad44e8e862db5aaa2))

## [3.263.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.263.0...v3.263.1) (2026-10-26)


### Bug Fixes

* **checkout:** webside asks ACS to check an address only when the store has ACS ([#243](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/243)) ([70b5cbe](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/70b5cbec40b7edaab1e753109277009e20b05f98))

# [3.263.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.262.6...v3.263.0) (2026-10-26)


### Features

* **checkout:** webside asks the shopper to accept the terms before ordering ([#242](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/242)) ([0f6ae53](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0f6ae538d63b8b1d5f166e2c8906584406b73e5b))

## [3.262.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.262.5...v3.262.6) (2026-10-26)


### Bug Fixes

* **gift-cards:** webside reads the store's amount limits; checkout and gift-card logic shared by both trees ([#241](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/241)) ([12c2838](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/12c2838c2e2f3acb11e130840ec82945c99d860d))

## [3.262.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.262.4...v3.262.5) (2026-10-26)


### Bug Fixes

* **product:** webside reads low stock at the product's own threshold, everywhere, and preloads no unseen image ([#240](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/240)) ([f3d90d9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f3d90d93c47b176198824e4f02fbe9181dee0cb0))

## [3.262.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.262.3...v3.262.4) (2026-10-26)


### Performance Improvements

* **product:** the product page asks for its images and reviews with the product, from one composable ([#239](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/239)) ([12efe8c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/12efe8c4c2305e76484d62237de418e960d8936f))

## [3.262.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.262.2...v3.262.3) (2026-10-25)


### Bug Fixes

* **orders:** a failed invoice request says Django's reason, on every order page ([#234](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/234)) ([3ded3a3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3ded3a376c2ed257dd516a3b674d17944e2eab75))

## [3.262.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.262.1...v3.262.2) (2026-10-25)


### Bug Fixes

* **blog:** webside's post, category and author pages run the shared page logic ([#233](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/233)) ([26fe3ef](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/26fe3efcfe509eede11c75f26fd3d87a0bcf2f2b))

## [3.262.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.262.0...v3.262.1) (2026-10-25)


### Bug Fixes

* **openapi:** the generated client no longer knows the federated search ([#232](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/232)) ([b5e0095](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b5e00953ad8e00a197e63da2e8550900a67787e1)), closes [#324](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/324)

# [3.262.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.261.1...v3.262.0) (2026-10-25)


### Features

* **seo:** the Organization states the store's return terms ([#231](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/231)) ([9d52061](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9d5206147f550bc935a051b88d5da13a084f2317))

## [3.261.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.261.0...v3.261.1) (2026-10-25)


### Bug Fixes

* **search:** webside's search page runs the platform's searches ([#230](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/230)) ([cbe88a0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cbe88a00671ee3bc3858009dc6719c327d27dadb))

# [3.261.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.260.3...v3.261.0) (2026-10-24)


### Features

* **demo:** the demo store's logo, light and dark ([#229](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/229)) ([0c0f7c1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0c0f7c138a4a40ff6c032af0770966549b204477))

## [3.260.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.260.2...v3.260.3) (2026-10-24)


### Bug Fixes

* **seo:** a store without a logo prints no empty share image ([#228](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/228)) ([b78b250](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b78b250a37dc2bba5ec2ae5ecce6b81b84abc1af))

## [3.260.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.260.1...v3.260.2) (2026-10-24)


### Bug Fixes

* **logging:** a browser fetch that got no response is a warning from every site ([#227](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/227)) ([e7279a0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e7279a097ebe3279b3185a7da3b8857cc3f861c7))

## [3.260.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.260.0...v3.260.1) (2026-10-24)


### Bug Fixes

* **product:** the prior price names the 30 days before the reduction ([#226](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/226)) ([77b862d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/77b862d472885039919099d059d3b8cdff6d92e8))

# [3.260.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.259.3...v3.260.0) (2026-10-24)


### Features

* **product:** the price trend opens in a dialog from beside the rating ([#225](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/225)) ([3200cdd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3200cdd38364c3632569b329ab6b22328fc735ce))

## [3.259.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.259.2...v3.259.3) (2026-10-24)


### Bug Fixes

* **deps:** @nuxt/icon 2.6.0 and pnpm 12.15.0 ([#224](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/224)) ([793e158](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/793e1582f6276a9f1d81bc213a5c7fffd8b5f522))

## [3.259.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.259.1...v3.259.2) (2026-10-24)


### Bug Fixes

* **product:** the price trend sized for a phone ([#223](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/223)) ([9c9fab7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9c9fab740056bebb514b1c869b652971c47e3da4))

## [3.259.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.259.0...v3.259.1) (2026-10-24)


### Bug Fixes

* **product:** the price trend in the store's accent, its axis from the lowest price ([#222](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/222)) ([aa599f4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/aa599f4c912316690ffdc016e6a7fb355955db59))

# [3.259.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.258.0...v3.259.0) (2026-10-24)


### Features

* **product:** a price trend on the product page ([#221](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/221)) ([edbc311](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/edbc311af16ffdcfcabb64fa64643199f0079cfe))

# [3.258.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.257.11...v3.258.0) (2026-10-24)


### Features

* **seo:** merchant policies in the Organization node, product sku matches the feed ([#220](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/220)) ([ae497cd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ae497cd75734153a63b09053209a243a1e2509fe))

## [3.257.11](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.257.10...v3.257.11) (2026-10-24)


### Bug Fixes

* **deps:** bump nuxt 4.6.2, nuxt ui 4.12.0, vitest 5.0.5 and the other minor and patch deps ([#219](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/219)) ([06e9d13](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/06e9d131fc600695258f7460a8f85951775a2d70))

## [3.257.10](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.257.9...v3.257.10) (2026-10-24)


### Bug Fixes

* **seo:** the title takes the separator the head resolves ([#218](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/218)) ([d4d83b3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d4d83b3f193fb4420b1fdb8699ab790af01e0e24))

## [3.257.9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.257.8...v3.257.9) (2026-10-24)


### Bug Fixes

* **seo:** a page title carries the store's name once ([#217](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/217)) ([50c3af8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/50c3af85395e41a241471a63e38afe0120c451ff))

## [3.257.8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.257.7...v3.257.8) (2026-10-24)


### Bug Fixes

* **seo:** plain text keeps the words of adjacent HTML blocks apart ([#216](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/216)) ([0d3a199](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0d3a1993b20ad0a7e5a17d1b8bcdd8c537b3488b))

## [3.257.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.257.6...v3.257.7) (2026-10-24)


### Bug Fixes

* **seo:** product structured data names the category and describes in plain text ([#215](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/215)) ([f45e97f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f45e97f61920979fbe39059f3b3d68d52f90c82a))

## [3.257.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.257.5...v3.257.6) (2026-10-24)


### Bug Fixes

* **webside:** product page reports the store's currency and no invented shipping terms ([#214](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/214)) ([21db43d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/21db43d7a229a09bd964959588d920daa470d36b)), closes [#107](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/107)

## [3.257.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.257.4...v3.257.5) (2026-10-24)


### Performance Improvements

* **inp:** name the control of a slow interaction whose element is gone ([#213](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/213)) ([6bb141a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6bb141ab20f9026ab577439e155372d1afcd193e)), closes [#156](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/156)

## [3.257.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.257.3...v3.257.4) (2026-10-24)


### Bug Fixes

* **warm-cache:** ask for a payload only where Nuxt extracts one ([#212](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/212)) ([1bb10a6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1bb10a6d8c9756944bd42d093e1cee3422d89ba9))

## [3.257.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.257.2...v3.257.3) (2026-10-23)


### Bug Fixes

* **checkout:** offer the invoice from the b2bInvoicing store feature ([#211](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/211)) ([ecedfd4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ecedfd473c68e00581097315f73454f30c10f997))

## [3.257.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.257.1...v3.257.2) (2026-10-23)


### Bug Fixes

* **loyalty:** read the programme's figures from the one public settings payload ([#210](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/210)) ([efde7e1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/efde7e187d65c49f52d3c49539a33b7ed822d879))

## [3.257.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.257.0...v3.257.1) (2026-10-23)


### Bug Fixes

* **webside:** read store features and preferences like the default tree ([#209](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/209)) ([f52abae](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f52abaedffbdaad42ce993d30776f6a3bc143447))

# [3.257.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.256.3...v3.257.0) (2026-10-23)


### Features

* **preferences:** read the store preferences from TenantConfig ([#208](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/208)) ([79e4617](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/79e46173613f766a5ed80ed62886b48a2ed68b79))

## [3.256.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.256.2...v3.256.3) (2026-10-23)


### Bug Fixes

* **settings:** keep no default for a store setting the API sends ([#207](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/207)) ([4d6390c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4d6390cea7c5536c122a3285d4edf2db09ee8469))

## [3.256.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.256.1...v3.256.2) (2026-10-22)


### Performance Improvements

* **ui:** stop switches, checkboxes and radios forcing a layout as they render ([#206](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/206)) ([104af07](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/104af07c605fca7a2ab2622fcc744f55c7487566)), closes [#156](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/156)

## [3.256.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.256.0...v3.256.1) (2026-10-22)


### Bug Fixes

* **api:** read the pay way's settlement, not its deprecated online mirror ([#205](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/205)) ([3d5a6ca](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3d5a6ca252bb8102391edad674a366132992882d)), closes [#305](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/305)

# [3.256.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.255.19...v3.256.0) (2026-10-21)


### Features

* **checkout:** disable delivery options the cart is too large for; cache custom pages ([#203](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/203)) ([9eeb75f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9eeb75f7cd4d6f24e31b3125ba10bd87f00911c3))

## [3.255.19](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.255.18...v3.255.19) (2026-10-20)


### Bug Fixes

* **api:** regenerate the client from the API without German ([#202](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/202)) ([8267877](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8267877c7c32e81e0fe337d5420c9f480e8a6660)), closes [django#297](https://github.com/django/issues/297)

## [3.255.18](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.255.17...v3.255.18) (2026-10-20)


### Bug Fixes

* **checkout:** a retried order submit can never create a second order ([#201](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/201)) ([3253940](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3253940c8b9537c04d78c5440cd10a5a8f9193f3))

## [3.255.17](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.255.16...v3.255.17) (2026-10-20)


### Performance Improvements

* **fonts:** send each store only its own font faces, without layout shift ([#197](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/197)) ([917b12b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/917b12b5937531ecc658a5dfaa3841c2641b6a5a))
* reusable media preconnect, layout-sized gallery photos, WebP funding banner ([#196](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/196)) ([ff91c6f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ff91c6fe384a0b629d34f4a0ba42f23203ce8a14))

## [3.255.16](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.255.15...v3.255.16) (2026-10-20)


### Bug Fixes

* **auth:** treat allauth's 429 as a known response, not an unexpected failure ([#199](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/199)) ([b20f944](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b20f944e7289dad9c1263ec59e9d1c18cc319c65))

## [3.255.15](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.255.14...v3.255.15) (2026-10-20)


### Bug Fixes

* **chat:** show a failed step as failed and let the shopper retry a failed message ([#186](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/186)) ([90bb30d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/90bb30da372340511974d0e7f0b88039d4c157fd))


### Performance Improvements

* **cache:** anonymous pages are cacheable at the edge, personal pages never ([#194](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/194)) ([243e8ec](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/243e8ec4f35156890f830c69a88ac0cff013c0dd))
* **inp:** report slow interactions, load gtag off the tap and premount the phone menu ([#198](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/198)) ([9c3397a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9c3397af605c59fe5bd01c20f3eb51ff7f8b70a2))
* **media:** YouTube embeds load on click and set no cookies before consent ([#195](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/195)) ([290b8cf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/290b8cfeb23021d9be7e4f6e0353c11c2cca72e1))

## [3.255.14](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.255.13...v3.255.14) (2026-10-19)


### Bug Fixes

* **i18n:** untranslated products show the store's default language, never a blank name ([#192](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/192)) ([cdaff44](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cdaff44a2b053e25cc69a56a4b536e0947098e56))

## [3.255.13](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.255.12...v3.255.13) (2026-10-19)


### Bug Fixes

* **errors:** read an allauth body only from under allauth's own wrapper ([#190](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/190)) ([cb75608](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cb7560835b03078fc0616f37e8d87ffc8a6c2c1e))

## [3.255.12](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.255.11...v3.255.12) (2026-10-19)


### Bug Fixes

* **recommendations:** empty-cart suggestions and client-side impressions ([#191](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/191)) ([8ab3f54](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8ab3f549e85f11614b4f468421c3db32860fd768))

## [3.255.11](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.255.10...v3.255.11) (2026-10-19)


### Bug Fixes

* **navigation:** the phone menu lists the store's Mobile menu ([#189](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/189)) ([df3ebc6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/df3ebc65ab7e91c1ab828629ecfe69c7d570d747))

## [3.255.10](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.255.9...v3.255.10) (2026-10-19)


### Bug Fixes

* **errors:** every route answers Django's error body in one shape ([#188](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/188)) ([594704e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/594704eb79cce50fc0a9ea515cbb830fa17c7ea2))

## [3.255.9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.255.8...v3.255.9) (2026-10-19)


### Bug Fixes

* **loyalty:** never request loyalty data on a store that has it switched off ([#187](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/187)) ([1190d56](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1190d56a528d52d2fc3b319d773bf4463011883b))

## [3.255.8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.255.7...v3.255.8) (2026-10-19)


### Bug Fixes

* **seo:** hreflang lists only self-canonical locale versions ([#185](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/185)) ([fd2426a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fd2426a736a4990cc60b44ee4fd337bc6e0f5033))

## [3.255.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.255.6...v3.255.7) (2026-10-19)


### Bug Fixes

* **errors:** show the server's reason everywhere, with field errors inline ([#183](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/183)) ([9752dda](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9752dda1454814f4e962fe1678e46fd0c74ee46a))

## [3.255.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.255.5...v3.255.6) (2026-10-19)


### Bug Fixes

* **observability:** bump evlog and return the request id to the browser ([#181](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/181)) ([6d66017](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6d66017714eba2d6912a540c6938cd515ca06d65))

## [3.255.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.255.4...v3.255.5) (2026-10-18)


### Bug Fixes

* **checkout:** free shipping and free payment fee read the order value from the cart ([#180](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/180)) ([40adfaf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/40adfafd69e06e86ccff7a8c7097744bb6e24722))

## [3.255.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.255.3...v3.255.4) (2026-10-18)


### Bug Fixes

* **a11y:** label the skip link on the sign-in pages ([#179](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/179)) ([6c59f1e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6c59f1eceb65f89aa7b011bb11341c87a70332d8))

## [3.255.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.255.2...v3.255.3) (2026-10-18)


### Bug Fixes

* **auth:** sign-out clears the session instead of writing it back ([#178](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/178)) ([34e0a28](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/34e0a28401a3551d42b2c06cc46a1dff80b8f840))

## [3.255.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.255.1...v3.255.2) (2026-10-18)


### Bug Fixes

* **auth:** sign in with the typed credentials when the browser is still signed in ([#176](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/176)) ([236d238](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/236d238328bcf812f2af4df44ab9c312598702b7))

## [3.255.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.255.0...v3.255.1) (2026-10-18)


### Bug Fixes

* **cache:** move a store's cache epoch only on a purge that changes its tenant config ([#175](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/175)) ([18d0b92](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/18d0b92fcc6eb8e54fbb75d7f4d39002901d3462))

# [3.255.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.254.1...v3.255.0) (2026-10-18)


### Features

* **orders:** a specimen receipt download on demo-store orders ([#173](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/173)) ([95832c5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/95832c56c3fc92f49e9f3f8e5c854c863df618aa))

## [3.254.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.254.0...v3.254.1) (2026-10-17)


### Bug Fixes

* **openapi:** accept product and shipping responses without the original-URL fields ([#172](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/172)) ([b2920f8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b2920f8b00ef8e003cd584285e50ce6cda0f7c4c)), closes [grooveshop-django-api#238](https://github.com/grooveshop-django-api/issues/238)

# [3.254.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.253.1...v3.254.0) (2026-10-17)


### Features

* **chat:** the assistant acts on a signed-in shopper's cart; add to cart carries the order source ([#170](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/170)) ([35bc481](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/35bc48136c6f436e0b394480a75fe788be891a19))

## [3.253.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.253.0...v3.253.1) (2026-10-17)


### Bug Fixes

* **webside:** keep the signed-in header inside a phone viewport ([#171](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/171)) ([ae7f527](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ae7f52743dafb4f76e7c52015102543a5ef9008e))

# [3.253.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.252.9...v3.253.0) (2026-10-17)


### Features

* **reviews:** one mobile-first review UI for every store, webside included ([#169](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/169)) ([99d573e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/99d573e1b20fe50ca545e30d66671ef42a2e0a82)), closes [#reviews](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/reviews) [#reviews](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/reviews) [#reviews](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/reviews)

## [3.252.9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.252.8...v3.252.9) (2026-10-17)


### Bug Fixes

* **checkout:** carrier logos render through media-stream at their size ([#167](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/167)) ([3b08981](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3b08981135dcc97ca9fe41d26c7626b35a8b8780))

## [3.252.8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.252.7...v3.252.8) (2026-10-17)


### Bug Fixes

* **checkout:** webside: an error on a hidden saved-address field opens the fields ([#164](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/164)) ([4085ae1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4085ae18ab2929a260add6dc537903f9af0b2c10))

## [3.252.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.252.6...v3.252.7) (2026-10-17)


### Bug Fixes

* **seo:** product structured data names each image by its media-stream search URL ([#166](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/166)) ([2a4177c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2a4177ca2e232ba35cb8d0709dee2ca2f0746996))

## [3.252.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.252.5...v3.252.6) (2026-10-17)


### Bug Fixes

* **cart:** one add-to-cart toast on webside too, updated in place ([#163](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/163)) ([10e631e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/10e631ecc4d9fb16d93c44fca314fc528a454519))

## [3.252.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.252.4...v3.252.5) (2026-10-17)


### Performance Improvements

* **cache:** one page-cache entry and one render for every ad-tagged URL of a cached page ([#162](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/162)) ([ec36340](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ec363403a7d4534fd1f20fc802349475f66bc80c))

## [3.252.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.252.3...v3.252.4) (2026-10-17)


### Bug Fixes

* **sitemap:** product image URLs name a real media-stream variant, through one URL builder ([#161](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/161)) ([222f4a0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/222f4a016a86eb021130efb882ebb842c161e528))

## [3.252.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.252.2...v3.252.3) (2026-10-17)


### Bug Fixes

* **privacy:** no session, attribution or session-length appearance cookie a visitor did not need; nuxt-auth-utils 0.5.32 ([#160](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/160)) ([94002b0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/94002b0a2309bfe412456c9b2538e80929869446)), closes [#143](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/143) [#144](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/144) [#145](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/145)

## [3.252.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.252.1...v3.252.2) (2026-10-16)


### Bug Fixes

* owner review batch 1 — blog, alerts, dock, checkout addresses, search locale, toasts, AI links, sign-in providers, receipt, chat cart ([#158](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/158)) ([1954149](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1954149aaf47834e5ba48b275f999a81c209f6a9)), closes [#147](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/147) [#150](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/150) [#152](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/152) [#153](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/153) [#149](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/149) [#151](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/151) [#148](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/148) [#entry](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/entry) [#154](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/154) [#155](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/155) [#128](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/128) [grooveshop-agent-gateway#24](https://github.com/grooveshop-agent-gateway/issues/24) [vasilistotskas/grooveshop-agent-gateway#24](https://github.com/vasilistotskas/grooveshop-agent-gateway/issues/24) [#146](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/146)

## [3.252.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.252.0...v3.252.1) (2026-10-16)


### Bug Fixes

* **fyteia:** blog prose keeps its paragraph rhythm and lays photographs out as a gallery ([#159](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/159)) ([54e2b5c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/54e2b5c26953c345802d82bbc1a69ec5d84e99ae))

# [3.252.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.251.1...v3.252.0) (2026-10-16)


### Features

* **chrome:** a language switch in the ekfyseosfyteias header, icon-only controls in its phone menu ([ff238e0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ff238e0a9ccbc80cd8f46867d839ac0908d049f5))

## [3.251.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.251.0...v3.251.1) (2026-10-15)


### Bug Fixes

* **legal:** a table in a legal document fits the column instead of scrolling ([#142](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/142)) ([1a0aeb9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1a0aeb9c40ef48948e773f5aef9a10c8c426cfe3))

# [3.251.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.250.0...v3.251.0) (2026-10-15)


### Features

* **chrome:** the funding strip in the visitor's language ([#141](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/141)) ([8648190](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8648190444a5b3c4121ab221ef58df13d276669d))

# [3.250.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.249.3...v3.250.0) (2026-10-15)


### Features

* **seo:** list every store's custom pages in its sitemap, pin the map to the store's location ([#140](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/140)) ([63b75af](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/63b75af77b68e960a47317565644b2eea137d7a2))

## [3.249.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.249.2...v3.249.3) (2026-10-15)


### Bug Fixes

* **seo:** one URL per layout, store-scoped structured data, banner box, shared sitemap cache ([#139](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/139)) ([da12120](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/da1212038d802d43aedfd99797425b66d1de1869))

## [3.249.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.249.1...v3.249.2) (2026-10-14)


### Bug Fixes

* **images:** show rich-text images as the editor sizes them, never padded ([#138](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/138)) ([a21e5dd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a21e5ddde83dff6d0241d6fba13acfe966351cd0))

## [3.249.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.249.0...v3.249.1) (2026-10-14)


### Bug Fixes

* name every accessibility preference in full, let the contact send button wrap ([#137](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/137)) ([fd54b60](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fd54b609fbe74385d86f5e3104d1672d1f1d7027))

# [3.249.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.248.1...v3.249.0) (2026-10-14)


### Features

* **ekfyseosfyteias:** keep the co-funding logos in view, add an accessibility toolbar ([#136](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/136)) ([77ccd6e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/77ccd6e5bf1f4b63a1b21fe30add284e297b2090))

## [3.248.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.248.0...v3.248.1) (2026-10-14)


### Bug Fixes

* **ekfyseosfyteias:** stop the phone carousels widening the page ([#135](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/135)) ([d8dde2a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d8dde2a2013c91327425f676e6c88ebfe76ebf8f))

# [3.248.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.247.8...v3.248.0) (2026-10-14)


### Features

* **ekfyseosfyteias:** map app links, phone carousels, sharper photos, cellar CTA spacing ([#134](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/134)) ([deeea1f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/deeea1feb6adc82539f17003ab2c6e531be1011e))

## [3.247.8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.247.7...v3.247.8) (2026-10-14)


### Bug Fixes

* **contact:** drop the unlabelled hidden controls WAVE flags ([#133](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/133)) ([060306d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/060306da5d2d17fb47b09a6f4bdcf9373390fca6))

## [3.247.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.247.6...v3.247.7) (2026-10-14)


### Bug Fixes

* **theme:** keep text on an operator colour at AA ([#132](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/132)) ([c243f6c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c243f6cd5bd22ea0d3efb2b4e27b316a112b6f31)), closes [#171717](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/171717) [#b3694b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/b3694b) [#171717](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/171717) [#b3694b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/b3694b) [#171717](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/171717)

## [3.247.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.247.5...v3.247.6) (2026-10-14)


### Bug Fixes

* **a11y:** draw the skip link's label in the readable-on-secondary colour ([#130](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/130)) ([08ec4ca](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/08ec4caa8eddd0b4a26100e9967e1b64a6c5d0b8)), closes [#d09d75](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/d09d75)

## [3.247.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.247.4...v3.247.5) (2026-10-14)


### Bug Fixes

* **ekfyseosfyteias:** polish header, CTA band, section rhythm and long headings ([#129](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/129)) ([7b7239d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7b7239d9063dec36524537c5264933507cc18423))

## [3.247.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.247.3...v3.247.4) (2026-10-14)


### Bug Fixes

* **a11y:** clear axe review items on the ekfyseosfyteias pages ([#127](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/127)) ([9b43aaa](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9b43aaa7bcb2b5aafef612bf25d8c3a1c5bc4333))

## [3.247.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.247.2...v3.247.3) (2026-10-14)


### Bug Fixes

* **shipping:** read every page of the ACS locker catalogue, not the first ten ([#125](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/125)) ([545faa2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/545faa2a902f2c670559b7012a8171adebb7f61a))

## [3.247.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.247.1...v3.247.2) (2026-10-14)


### Bug Fixes

* **assets:** let any origin read the build's stylesheets, scripts and fonts ([#124](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/124)) ([abb4b46](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/abb4b46875d088670b3c7522825b8521d8004063))

## [3.247.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.247.0...v3.247.1) (2026-10-14)


### Bug Fixes

* **hours:** leave the open/closed state unknown until the page has mounted ([#123](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/123)) ([f76e085](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f76e085cee9568923932603bb742755d832ed984))

# [3.247.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.246.1...v3.247.0) (2026-10-14)


### Features

* **ekfyseosfyteias:** present the blog as «Δράσεις» with its own index and post ([#121](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/121)) ([006ef4f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/006ef4f5911937dfa8118e82cfa8fb59c888012b))

## [3.246.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.246.0...v3.246.1) (2026-10-14)


### Bug Fixes

* **theme:** give Volt's dimmed text AA contrast, since every placeholder paints with it ([#120](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/120)) ([18d5b09](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/18d5b09c9eba6242a5c4379371cedcee3dc03223)), closes [#8a8a92](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/8a8a92) [#71717a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/71717a) [#696971](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/696971) [#8f8f98](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/8f8f98)

# [3.246.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.245.4...v3.246.0) (2026-10-14)


### Features

* **ekfyseosfyteias:** the store's new design, with an ΕΣΠΑ co-funding strip and two Greek fonts ([#119](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/119)) ([5f6264a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5f6264a662aed446cf3046c5ab8d2e9482a01bf4))

## [3.245.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.245.3...v3.245.4) (2026-10-13)


### Bug Fixes

* **features:** ask for nothing a store has switched off, and show none of it ([#118](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/118)) ([96e36c3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/96e36c3e1ac974d6fb064fa6dfc0cecdb66677f6))

## [3.245.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.245.2...v3.245.3) (2026-10-13)


### Bug Fixes

* **search:** find products on a store whose plan has no blog ([#117](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/117)) ([b4b2892](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b4b28924f6c879f11a157b309990e3ee59074541))

## [3.245.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.245.1...v3.245.2) (2026-10-13)


### Bug Fixes

* **openapi:** regenerate the API types without the deprecated discount percent ([#116](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/116)) ([e79178b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e79178bee7eda2989729631d946bf74d8719d2a7))

## [3.245.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.245.0...v3.245.1) (2026-10-13)


### Bug Fixes

* **logging:** report browser errors with their content, chunk load failures at warn ([#115](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/115)) ([86367d8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/86367d8757644cb9271a39c1d7de29efee68a9a7))
* **openapi:** regenerate the API types without the deprecated price fields ([#114](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/114)) ([b6af2e1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b6af2e11fe9268e7021c159406722a7e89b4c9fe))

# [3.245.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.244.2...v3.245.0) (2026-10-13)


### Bug Fixes

* **seo:** state og:image size only for the 1200x630 rendition ([#112](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/112)) ([697fc96](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/697fc96cf443bb6cdb9e6fb3aa8f27dbb534b078))


### Features

* **analytics:** send the Google Ads add-payment-info conversion ([#113](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/113)) ([512fa26](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/512fa263aee9c2a84b5eed2ceb9555204dbe1818))

## [3.244.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.244.1...v3.244.2) (2026-10-12)


### Bug Fixes

* **fonts:** enable only the font providers the families use ([#111](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/111)) ([f187145](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f187145a93c5983382e1bae86f45ef1fdaf6df91))

## [3.244.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.244.0...v3.244.1) (2026-10-12)


### Bug Fixes

* **products:** sort and filter prices on the effective price ([#108](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/108)) ([4867202](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/486720282206c5a72bba054eff9458b9a38055ac)), closes [vasilistotskas/grooveshop-django-api#140](https://github.com/vasilistotskas/grooveshop-django-api/issues/140)

# [3.244.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.243.11...v3.244.0) (2026-10-12)


### Features

* **product:** announce price reductions from the Omnibus prior price ([#107](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/107)) ([dcda0d5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/dcda0d5d94f146b11225320683108303d51ca612))

## [3.243.11](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.243.10...v3.243.11) (2026-10-12)


### Bug Fixes

* **auth:** resolve Django permissions for platform identities only ([3b041e1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3b041e16f453c0bb8014ad451f0b2062654afec3))

## [3.243.10](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.243.9...v3.243.10) (2026-10-12)


### Bug Fixes

* **openapi:** stop requiring the order's removed paidAmount ([#106](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/106)) ([8b538be](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8b538be5687ee83fb152e9401a21e033af1e1afb)), closes [#159](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/159)

## [3.243.9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.243.8...v3.243.9) (2026-10-12)


### Bug Fixes

* **orders:** read the order's amountDue ([#105](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/105)) ([f0bc552](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f0bc552aaecebddac92a0d8c34fcdd9fc17c7f9c)), closes [#158](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/158)

## [3.243.8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.243.7...v3.243.8) (2026-10-12)


### Bug Fixes

* **blog:** request webside's inline post images at its article column ([#102](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/102)) ([b2da40a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b2da40aaa451b8a14b3555b667aaea38fa7550b6))

## [3.243.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.243.6...v3.243.7) (2026-10-12)


### Bug Fixes

* **tenant:** give the demo store its own favicon ([#101](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/101)) ([c964793](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c964793bc09306a2d1772b6803a7ed78839f512b))

## [3.243.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.243.5...v3.243.6) (2026-10-12)


### Bug Fixes

* **orders:** explain a cancel refused because the courier has the parcel ([#99](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/99)) ([083dab0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/083dab09c5d18225d8b9a97af389401909b46c60))

## [3.243.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.243.4...v3.243.5) (2026-10-12)


### Bug Fixes

* **products:** count attribute values with the selection Django needs ([#100](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/100)) ([3ad5e68](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3ad5e688d084f4769f3d1c089371e57af776d328)), closes [#151](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/151)

## [3.243.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.243.3...v3.243.4) (2026-10-11)


### Bug Fixes

* **logging:** send the request id to Django and capture browser errors ([#98](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/98)) ([a1a91cf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a1a91cf5453c7a60a7c1713ea9fcfc2e37e4602e)), closes [#97](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/97)

## [3.243.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.243.2...v3.243.3) (2026-10-11)


### Bug Fixes

* **shipping:** the free-delivery meter honours a promotion's free shipping ([5530737](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5530737acab1dee85abfc2e6f0732b1153f94439))

## [3.243.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.243.1...v3.243.2) (2026-10-11)


### Bug Fixes

* **checkout:** say what each coupon does, and name the reward to add ([750acdc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/750acdc15bba7c4306d58f04267fbfad97be435b))

## [3.243.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.243.0...v3.243.1) (2026-10-11)


### Bug Fixes

* **cart:** tease offers that are short of items, and name inapplicable codes ([3200ece](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3200ece1451ba233d3a9d26a2e1abd91bfc61c77))

# [3.243.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.242.0...v3.243.0) (2026-10-10)


### Features

* **products:** badge promotions as an offer ([#96](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/96)) ([78d19b9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/78d19b9f789f2b99ed25c9a7264d63cc461488b8))

# [3.242.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.241.4...v3.242.0) (2026-10-10)


### Features

* **chat:** show product cards in the shop assistant ([#95](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/95)) ([5537cea](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5537cea23516fd572ecd7bbaf27a60e47fca8bf8))

## [3.241.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.241.3...v3.241.4) (2026-10-09)


### Performance Improvements

* **images:** bound article images to their column and serve 2x ([#94](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/94)) ([3263280](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3263280f9b1d1425c33298e05706473460a77b1a))

## [3.241.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.241.2...v3.241.3) (2026-10-09)


### Bug Fixes

* **server:** ship the request fixes of the nuxt/server migration ([8f2efe6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8f2efe6fcaa6f6755784c3b249d3d0c752f113fb))

## [3.241.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.241.1...v3.241.2) (2026-10-09)


### Bug Fixes

* **deps:** upgrade to Nuxt 4.6 and adopt its Nuxt 5 type contexts ([b58a1c2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b58a1c2c0512edffbf1b561a6aab87ef6acee2d6)), closes [nuxt/nuxt#36467](https://github.com/nuxt/nuxt/issues/36467)

## [3.241.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.241.0...v3.241.1) (2026-10-06)


### Bug Fixes

* **tenant:** resolve the store description locale in the component ([#93](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/93)) ([d746928](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d746928409546a37a6de28a6305ca931b6c911af))

# [3.241.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.240.2...v3.241.0) (2026-10-06)


### Features

* **tenant:** print the store description in the visitor's locale ([#92](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/92)) ([f36967e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f36967e68ce49330e353319bdba7671cdc8f86c8))

## [3.240.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.240.1...v3.240.2) (2026-10-06)


### Bug Fixes

* **logging:** ship browser log events to stdout and rate-limit ingest ([#91](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/91)) ([d56a13b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d56a13b1b0da46075f4f1aaa93ddaf120c934da3))

## [3.240.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.240.0...v3.240.1) (2026-10-05)


### Bug Fixes

* **observability:** keep every cart load in the logs and flag a signed-in shopper left without a cart ([#90](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/90)) ([5b2c874](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5b2c874da036d90df0ae9c175e1c704da56cc24e))

# [3.240.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.239.0...v3.240.0) (2026-10-05)


### Features

* **storefront:** search card fields, brand / in-stock / on-offer filters ([#89](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/89)) ([425fdf8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/425fdf83fbc1d24a20624ba21ef4556f81c81390)), closes [#117](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/117) [#118](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/118)

# [3.239.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.238.0...v3.239.0) (2026-10-05)


### Features

* **storefront:** consume Groove Volt API batch 2 ([#88](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/88)) ([aaea5be](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/aaea5be7f07f99a9b7cec080182435541726e50a)), closes [#116](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/116)

# [3.238.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.237.0...v3.238.0) (2026-10-05)


### Features

* **storefront:** consume Groove Volt API batch 1 ([#87](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/87)) ([76b14fd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/76b14fdf77cff5b8d26c420574be7c68e1645612)), closes [#115](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/115) [#115](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/115)

# [3.237.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.236.0...v3.237.0) (2026-10-05)


### Features

* **storefront:** Groove Volt legal, contact, feedback, newsletter, error pages and global overlays ([#86](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/86)) ([5fac8b4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5fac8b42fcaba8d7fe8baad933e5bb7c2ea66014))

# [3.236.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.235.0...v3.236.0) (2026-10-04)


### Features

* **blog:** Groove Volt blog index, post, category and author pages ([#85](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/85)) ([17b6f55](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/17b6f5580d4834ed8dc77d650604b36766324d15))
* **checkout:** Groove Volt checkout and order confirmation ([#83](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/83)) ([62209ef](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/62209efd4e1e6e3c3773e8ebb35722784a714a63))
* **offers:** Groove Volt offers, gift cards and rewards pages ([#84](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/84)) ([e194b2f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e194b2f801a17fc3a6506103fb82e2d5561f8c30))

# [3.235.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.234.0...v3.235.0) (2026-10-04)


### Bug Fixes

* **account:** accept a saved address without a region ([#82](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/82)) ([ef7ea1f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ef7ea1f52a7efec8710060d69dfd62bad1165c5b)), closes [grooveshop-django-api#113](https://github.com/grooveshop-django-api/issues/113)


### Features

* **cart:** Groove Volt cart page, cart drawer and add-to-cart toast ([#81](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/81)) ([15a4ce5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/15a4ce5c9f5d7168b53eef1ec8db15840ea68b2f))

# [3.234.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.233.0...v3.234.0) (2026-10-04)


### Features

* **account:** Groove Volt notifications, email topics, rewards, gift cards and business ([#80](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/80)) ([f2fb2c0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f2fb2c0ea3ec81ef692ff05c6e703cd02fb154cd))

# [3.233.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.232.1...v3.233.0) (2026-10-04)


### Features

* **account:** Groove Volt security, profile, two-step and privacy pages ([#79](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/79)) ([46cb879](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/46cb879ada7b96c68a6df86e1c078f236d7bfda4))

## [3.232.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.232.0...v3.232.1) (2026-10-03)


### Bug Fixes

* **favourites:** accept a favourite without a username ([#78](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/78)) ([09733b4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/09733b4848aa8c80152af6c4839712913d9b61e2))

# [3.232.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.231.1...v3.232.0) (2026-10-03)


### Features

* **account:** Groove Volt account shell, overview, orders, addresses, favourites and reviews ([#77](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/77)) ([156bbfb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/156bbfb3321df068db271af677cf08435b31deb7))

## [3.231.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.231.0...v3.231.1) (2026-10-03)


### Bug Fixes

* **auth:** keep the two-factor re-authentication pages behind sign-in ([#76](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/76)) ([4559525](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4559525a7e87d854fb834bb196154157c6aaa320))

# [3.231.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.230.0...v3.231.0) (2026-10-03)


### Features

* **auth:** Groove Volt sign-in, sign-up and re-authentication pages ([#75](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/75)) ([6731254](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6731254184831075c118136120cc2a62296c1647))

# [3.230.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.229.0...v3.230.0) (2026-10-03)


### Features

* **product:** Groove Volt product page, gallery, alerts and review dialogs ([#74](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/74)) ([f1b7fda](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f1b7fda18091f86612bc65eb3390b4d191d57a00))

# [3.229.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.228.2...v3.229.0) (2026-10-03)


### Features

* **consent:** the Groove Volt cookie banner and preferences ([#73](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/73)) ([1dd4cf0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1dd4cf040a74eca4d892ffa806e15f89c66745ef))

## [3.228.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.228.1...v3.228.2) (2026-10-03)


### Bug Fixes

* **search:** one "/" shortcut, and the search page hydrates cleanly ([#72](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/72)) ([b0d1d0a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b0d1d0a71dfee29cdae57f5621a706dec9174514))

## [3.228.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.228.0...v3.228.1) (2026-10-03)


### Bug Fixes

* **footer:** the seller identity is not inside a paragraph ([#71](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/71)) ([df8d9ba](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/df8d9ba21bc9f2228e32d3ca775167fb2fa30f8b))

# [3.228.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.227.1...v3.228.0) (2026-10-03)


### Features

* **listing:** Groove Volt listing, filters and search ([#70](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/70)) ([3e4f414](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3e4f4148dd131016e7823082bdc5c6e20b1f8b02))

## [3.227.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.227.0...v3.227.1) (2026-10-02)


### Bug Fixes

* **chrome:** the header fits every desktop width; Rewards and stats polish ([#69](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/69)) ([3a7915a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3a7915ad7134d5fe1caeb4ef5e39d0d0f63e3c66))

# [3.227.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.226.0...v3.227.0) (2026-10-02)


### Features

* **home:** Groove Volt home bands and product card ([#68](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/68)) ([b68f04b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b68f04baffeb47f725275662461d28b1d193db13))

# [3.226.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.225.0...v3.226.0) (2026-10-02)


### Features

* **webside:** freeze the account area, re-auth pages and newsletter confirmation ([#67](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/67)) ([8b132be](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8b132beb6cdbda9954e44596f1a011ec2951a729))

# [3.225.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.22...v3.225.0) (2026-10-02)


### Features

* **design:** Groove Volt theme and chrome ([#66](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/66)) ([97ad435](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/97ad435e0a6ef1055bd4c2a9e49b202181161488))

## [3.224.22](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.21...v3.224.22) (2026-10-01)


### Bug Fixes

* **checkout:** say why a cart too heavy for every carrier cannot ship ([#65](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/65)) ([7dd108b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7dd108b34a1325151f2ddfadfe6520a554566954))

## [3.224.21](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.20...v3.224.21) (2026-10-01)


### Bug Fixes

* take page-section props from Django's contract, leave view throttling to Django, and type the Viva return as the union it is ([#64](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/64)) ([33f7f78](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/33f7f78a058b9914a79075733fd597e88fcba7ce))

## [3.224.20](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.19...v3.224.20) (2026-10-01)


### Bug Fixes

* webside's page-size control works, an empty allauth config fails, and dead host fallbacks go ([#63](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/63)) ([fb55f1f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fb55f1f5e84e1ca42bae82869079717f6726a5ea))

## [3.224.19](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.18...v3.224.19) (2026-10-01)


### Bug Fixes

* **account:** subscriptions through the topic action, honest session and security lists, and one regions request ([#61](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/61)) ([088e4ec](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/088e4ecb90e0178a1b6c856c3d5caa16cdd12455))

## [3.224.18](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.17...v3.224.18) (2026-10-01)


### Bug Fixes

* **server:** one tenant host, backend origins by origin, and drift reported loudly ([#60](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/60)) ([b0ed919](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b0ed919116f5a1fe54ef8920c9d94520d48e5906))

## [3.224.17](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.16...v3.224.17) (2026-10-01)


### Bug Fixes

* **i18n:** languages a page is written in, unique legal anchors, and validation worded per kind ([#59](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/59)) ([fc0e18a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fc0e18ac717444e5d9ce186aed66581597c1ad20)), closes [grooveshop-django-api#103](https://github.com/grooveshop-django-api/issues/103)

## [3.224.16](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.15...v3.224.16) (2026-10-01)


### Bug Fixes

* **auth:** parse the return path like the browser, and drop the dead token handoff ([#58](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/58)) ([ea2fad8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ea2fad8fd641a97fda351bf33bfa0fac911d3704))

## [3.224.15](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.14...v3.224.15) (2026-10-01)


### Bug Fixes

* **loyalty:** ask for points only on a loyalty store, and price them at its ratio ([#56](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/56)) ([9b8013d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9b8013d783af1ee7559ad4a7521d53ed7e284a00))

## [3.224.14](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.13...v3.224.14) (2026-10-01)


### Bug Fixes

* **checkout:** settle the ACS address check, and survive a Python-only postcode format ([#57](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/57)) ([8ef05e1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8ef05e12799c3eaaf118ecb2fab1c334be604db7))

## [3.224.13](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.12...v3.224.13) (2026-10-01)


### Bug Fixes

* **products:** real price bounds, sane URL filters, and exact product text ([#55](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/55)) ([e1ec20b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e1ec20b877ab0565a3ebc0310f0f4464e1974ba4))

## [3.224.12](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.11...v3.224.12) (2026-09-30)


### Bug Fixes

* **checkout:** keep the priced payment intent, and the order on the success page ([#54](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/54)) ([768d729](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/768d7297a5885fddb0e136050a1292dbf519021c))

## [3.224.11](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.10...v3.224.11) (2026-09-30)


### Bug Fixes

* **checkout:** book the ACS locker the shopper picked on the map ([#53](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/53)) ([5181442](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5181442c95d4c3c9f7fd6804edffaa426fd7d6bf))

## [3.224.10](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.9...v3.224.10) (2026-09-30)


### Bug Fixes

* handle every failed $api call in a catch, not in ofetch's hooks ([#52](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/52)) ([542f9ba](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/542f9ba9e08af9801d412df2c407e8046ec34c40))

## [3.224.9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.8...v3.224.9) (2026-09-30)


### Bug Fixes

* **products:** show recommendation discounts at their VAT-inclusive price ([#46](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/46)) ([a3e56ba](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a3e56bac7c3d472698fd001bf37c181c59ccf20d))

## [3.224.8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.7...v3.224.8) (2026-09-30)


### Bug Fixes

* **checkout:** show both halves of the stock-shortage line ([#51](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/51)) ([0f16ff9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0f16ff93345f3e730794b039d252bd6d9c9594d3))

## [3.224.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.6...v3.224.7) (2026-09-30)


### Bug Fixes

* **account:** keep the saved birth day, and settle a rejected profile save ([#50](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/50)) ([7acf56f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7acf56f93ebf870227d00db15625a3ca1801fb47))

## [3.224.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.5...v3.224.6) (2026-09-30)


### Bug Fixes

* **loyalty:** read the loyalty settings with the shared truthiness rule ([#48](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/48)) ([50a28e3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/50a28e3bb952bb85678384a6750487ee1b8a593a))

## [3.224.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.4...v3.224.5) (2026-09-30)


### Bug Fixes

* **cart:** read a missing stock figure the same way in every stock check ([#47](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/47)) ([0a2d3b1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0a2d3b16482a0d6f0920c36183980dd9d4e41f28))

## [3.224.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.3...v3.224.4) (2026-09-30)


### Bug Fixes

* **sitemap:** read the sitemap's catalogue in the request locale ([#49](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/49)) ([9388185](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/938818511852053b616e46872a15d4c3278169e3))

## [3.224.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.2...v3.224.3) (2026-09-30)


### Bug Fixes

* **cart:** actually drop the cart id from the session when it is cleared ([#45](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/45)) ([3308d3e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3308d3ebbc3506a3fbdfa8d6d418f87a69ea92f0))

## [3.224.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.1...v3.224.2) (2026-09-30)


### Bug Fixes

* **checkout:** place the order when a third-party cookie is malformed ([#44](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/44)) ([bbe7368](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bbe73687b2b70ccf7d3d08f4b388e91a29b5fb59))

## [3.224.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.224.0...v3.224.1) (2026-09-30)


### Bug Fixes

* count product views per visitor and sync the API contract ([61d00d7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/61d00d73fb49dae2914d98bb164f84e977d41361)), closes [#98](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/98)

# [3.224.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.223.3...v3.224.0) (2026-09-30)


### Features

* **checkout:** scope the pay ways to the delivery country ([#41](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/41)) ([f9ded12](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f9ded12d12f194f9cacc9aa2f896bdf1fbad49b9))

## [3.223.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.223.2...v3.223.3) (2026-09-29)


### Bug Fixes

* **checkout:** no row-sized gap under the pinned countries in the phone picker ([#40](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/40)) ([39b595a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/39b595a4a5bc83a091f9dac90cccef57499f3ceb))

## [3.223.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.223.1...v3.223.2) (2026-09-29)


### Bug Fixes

* **account:** make the address-book country and region selects full width ([#39](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/39)) ([64d9ab6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/64d9ab6862f2ac54c3184e0e95673808a3372b32))

## [3.223.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.223.0...v3.223.1) (2026-09-29)


### Bug Fixes

* **account:** match the address-book phone field size and make country/region autofillable ([#38](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/38)) ([0af25cb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0af25cbbb70952331cab28096c0c06ff03ea8e61))

# [3.223.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.222.1...v3.223.0) (2026-09-29)


### Features

* **account:** use the phone flag picker in the address book and settings ([#35](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/35)) ([ac4ae87](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ac4ae87276df8422f0e126f9828449671f3af10f))

## [3.222.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.222.0...v3.222.1) (2026-09-29)


### Bug Fixes

* **checkout:** stop the phone picker looping when the delivery country changes ([#34](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/34)) ([edf6c03](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/edf6c03ca2e966f66d976693885f3cb8c5f89bba))

# [3.222.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.221.0...v3.222.0) (2026-09-29)


### Features

* **checkout:** pick the phone's country with a flag picker next to the number ([#33](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/33)) ([c11c820](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c11c820db6d94c7d9aa5eea81d0e617fc8910963))

# [3.221.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.220.0...v3.221.0) (2026-09-29)


### Features

* **checkout:** one phone field that accepts any country, and ask for the country first ([#32](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/32)) ([c5550d1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c5550d14cbb74d5d87f4da1e28a30fede7e5abc3))

# [3.220.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.219.4...v3.220.0) (2026-09-29)


### Features

* Bump Versions ([40949e4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/40949e4db715ad08aec011ce6f04b239a4dcf34d))

## [3.219.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.219.3...v3.219.4) (2026-09-29)


### Bug Fixes

* **maps:** send the CARTO basemaps key with every tile request ([#31](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/31)) ([e721780](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e721780ffabe9cc92c7232e023d041d202077430)), closes [grooveshop-django-api#88](https://github.com/grooveshop-django-api/issues/88)

## [3.219.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.219.2...v3.219.3) (2026-09-28)


### Bug Fixes

* **checkout:** accept the BoxNow locker country as the ISO code the widget sends ([#30](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/30)) ([e13ca1d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e13ca1d05528d81cfc82012ec516cf2e34d77a7c))

## [3.219.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.219.1...v3.219.2) (2026-09-28)


### Bug Fixes

* **checkout:** keep the regions list and saved-address checks on the selected country ([#29](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/29)) ([242f6ad](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/242f6ad4c6951b65370c1eaf2b4fdfd7d2d313d3))

## [3.219.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.219.0...v3.219.1) (2026-09-28)


### Bug Fixes

* **blog:** space an FAQ answer as the editor saves it ([49f6894](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/49f68947c5d2884deffec2ffd1a0cf516b911203))
* **blog:** the FAQ question shows the footer's keyboard focus ring ([462117f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/462117f7c84d9c32c7720a5b6b8eb197a6194118))

# [3.219.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.218.0...v3.219.0) (2026-09-28)


### Bug Fixes

* **boxnow:** accept only a locker from the delivery country's map ([4419707](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/44197075ecd1a4c794331d5bd401d647a9f8df65))
* **checkout:** apply only the latest shipping-options response ([e4dc6e0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e4dc6e0903ce2de31c4510de5e6ab4de25b31238))
* **checkout:** hide the region field entirely for a country with no regions ([e44e9ed](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e44e9ed2190b18d7a6a8cdc18834a03486442044))
* **checkout:** never submit or price a shipping choice that is not available ([a9f4317](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a9f431783b53ccf18aa0918621bf0520e5bf8e65))
* **phone:** strip national prefixes the way the metadata defines them ([84791b5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/84791b56ce8d06a92c36f050d350a395a4cc38e2))
* **typecheck:** resolve nuxt typecheck errors from the region/pricing changes ([267387b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/267387b0b4301f635c21e3a5edf0b1e9d59ad7df))


### Features

* **boxnow:** make the locker widget and carrier registry country-aware ([123911b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/123911b75e3ef4077db201353af7518d14c0ad05))
* **checkout:** price shipping from live ShippingRate options, not settings ([5034283](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/503428347ec8ce1806da893768c3ca4ef362e366))
* **phone:** validate phone numbers against the country row, not Greece ([d42b921](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d42b921a74e0f93dcf97aa49261e3abcfeab527c))

# [3.218.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.217.1...v3.218.0) (2026-09-28)


### Features

* **blog:** FAQ items styled as the mobile footer's accordion ([5261392](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5261392965ec0a9c24842a19978715f08d1306ea))

## [3.217.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.217.0...v3.217.1) (2026-09-28)


### Bug Fixes

* **blog:** render the author bio's paragraphs ([e6903fe](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e6903fecd0ab01bf620e03bad64eb47eb45fcfd6))

# [3.217.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.216.3...v3.217.0) (2026-09-27)


### Features

* **checkout:** send where the shopper came from with the order ([4a2a08e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4a2a08eb2e744b1e3e3efaad413ee10da20a5d8c))

## [3.216.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.216.2...v3.216.3) (2026-09-27)


### Bug Fixes

* **cache:** no route rule for /info, which has no index page ([c7d6bd0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c7d6bd000446b9fe210a331abacc5891a0ae70ee))

## [3.216.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.216.1...v3.216.2) (2026-09-27)


### Performance Improvements

* **cache:** cache /offers, /loyalty-program and the /info CMS pages ([04263bc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/04263bcc703246633f10e52e2256c38dd2997803))

## [3.216.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.216.0...v3.216.1) (2026-09-27)


### Performance Improvements

* **cache:** cache the English pages like the Greek ones ([803ae03](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/803ae035ac8002ee9c607da85246d2711fc6f67b))

# [3.216.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.215.0...v3.216.0) (2026-09-26)


### Features

* **edge:** let Cloudflare cache the pages Nitro serves from its page cache ([8a78575](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8a78575985d29249be58ee8f5a11c17b6331fbb8))

# [3.215.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.214.0...v3.215.0) (2026-09-26)


### Features

* **device-class:** classify User-Agents exactly as Cloudflare does ([ee0c5a3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ee0c5a31ba3d70ea11259a941fb72ba1c0f03ce5))

# [3.214.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.213.1...v3.214.0) (2026-09-26)


### Features

* **logging:** tell the cache warm-up's renders from visitors' ([002c01c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/002c01c9e910904ff71d158155c68520a50edd73))

## [3.213.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.213.0...v3.213.1) (2026-09-26)


### Bug Fixes

* **session:** anonymous visitors get no session cookie ([bd3635c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bd3635cf8eaa83947b669126f2182caf04306e8d))

# [3.213.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.212.0...v3.213.0) (2026-09-26)


### Features

* **logging:** browser, OS, device class, bot and country on page events ([8bc0fae](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8bc0faeec8598ade3fdd44401ba0cbff1857c7e4))

# [3.212.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.211.1...v3.212.0) (2026-09-25)


### Features

* **checkout:** check the address against the country's postcode format ([335a59c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/335a59cbab64daea0fc059f7b42f60eb4fcc7cbb))
* **deploy:** warm the page cache of a new build ([ec5f7b7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ec5f7b79b117b24c7bac81bc8daf223c7ebd9b84))

## [3.211.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.211.0...v3.211.1) (2026-09-25)


### Bug Fixes

* **logging:** the store is on every log line ([01ed601](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/01ed601806eb70b76439e93776267be407c777ae))

# [3.211.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.210.1...v3.211.0) (2026-09-25)


### Bug Fixes

* **scripts:** capture-ssr sends the Host it is given ([cd56977](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cd56977faf0423b3decdb75127ae0470f2110ef0))


### Features

* **logging:** page renders are wide events too ([47dab0b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/47dab0ba1a6090885b1475a0e3ff1afcb2aa5af6))


### Performance Improvements

* **ssr:** fetch each key once per server render ([ad19a77](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ad19a778ec1daf8e34ad65d8dc2ac6d23b968a1b))

## [3.210.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.210.0...v3.210.1) (2026-09-24)


### Performance Improvements

* **server:** resolve the runtime config once, not on every request ([1172b4c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1172b4c2319d068243e90078e958d824adde4bae))

# [3.210.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.209.0...v3.210.0) (2026-09-24)


### Features

* **i18n:** every API call states the page's language ([25817d1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/25817d1772bcd747b51f010a5d9d9c2ac6e77682))

# [3.209.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.208.1...v3.209.0) (2026-09-24)


### Features

* **notifications:** open a notification link in the viewer's locale ([8eb25e9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8eb25e9230e50b145947cff0ec7cf6951c4869a5))

## [3.208.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.208.0...v3.208.1) (2026-09-23)


### Bug Fixes

* **cache:** keep reconnecting to Redis instead of giving up ([5bdfefa](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5bdfefa89b472d2c5e0bb5d187054828bd543cbe))

# [3.208.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.207.0...v3.208.0) (2026-09-23)


### Features

* **newsletter:** a double opt-in signup form on the newsletter band ([63f519f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/63f519f7ce2c49408ee7073d6b7c88ff4c55f687))

# [3.207.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.206.0...v3.207.0) (2026-09-23)


### Bug Fixes

* **blog:** lay the like count beside its icon, as the comment count is ([99d59e4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/99d59e49bb7a05eec24db064abd0349d6912c463))


### Features

* **seo:** AI Catalog discovery for the MCP Server Card ([48c8c7c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/48c8c7ce9ce93817ae9d77e8adefe0287e4c3be3))
* **seo:** read SEO fields from the per-language translations ([ef9b2cd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ef9b2cd5455c7c0d08db6435eb434086cd0953f7))

# [3.206.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.205.3...v3.206.0) (2026-09-23)


### Bug Fixes

* **a11y:** a valid stats list, and names that match what buttons show ([9e7cdb6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9e7cdb66288f3f26e9b31dd58e369e4a79aae98e))
* **blog:** one post card at every width, whose images actually load ([192f34c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/192f34cc39b022e731666977b87a3e447a554ba6))
* **i18n:** keep the locale on product links and search results ([972ff80](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/972ff803f12665f517fcede9e95df18da0f9da38))
* **server:** send the visitor's IP and proof of edge on every backend call ([46810bf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/46810bf8e70aea61e13834300f598d6140cfcebd))


### Features

* **home:** testimonials as quotations, and a coupon's tear line on offers ([4649590](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/46495906d87990d5f1887d0697d3f3b0a061d7a7))


### Performance Improvements

* **hero:** size the hero photo with srcset, and preload it at high priority ([91fa488](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/91fa488ea37cf797c3eff7c767119095482f54e7))

## [3.205.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.205.2...v3.205.3) (2026-09-22)


### Bug Fixes

* **build:** tag every client JS file name with the build, so a name never changes meaning ([85dd510](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/85dd510b081d41a3c956e5c0e17eee73f6dbdf98)), closes [#36198](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/36198)

## [3.205.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.205.1...v3.205.2) (2026-09-22)


### Bug Fixes

* **docker:** let Tailwind see .gitignore so the build emits one stylesheet ([5defc7c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5defc7cdc671489a6c1c6ad7cdbdd2420e578f4f))

## [3.205.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.205.0...v3.205.1) (2026-09-22)


### Bug Fixes

* **docker:** copy the pnpm patches into the install layer ([a33660b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a33660b52dbf6d2a85699f52f7f5622d74addada))

# [3.205.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.20...v3.205.0) (2026-09-22)


### Bug Fixes

* **data:** let a lazily hydrated fetch read the payload it was rendered from ([34d4688](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/34d46882fbbd99383966ab1f5c715ab57f2cb803)), closes [nuxt/nuxt#32443](https://github.com/nuxt/nuxt/issues/32443) [#32447](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/32447)
* **deps:** patch reka-ui so a half-step rating hydrates without a mismatch ([aeb2568](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/aeb256857889cfd4985ecc65c3b5da3f01cfb003))


### Features

* **home:** redraw the storefront homepage as a panel hero and three band shapes ([1dcf8c8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1dcf8c816a7576f14170facb8c812abc3785e525))

## [3.204.20](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.19...v3.204.20) (2026-09-22)


### Bug Fixes

* **a11y:** let the category chips use their button's own foreground ([d31724e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d31724e3cd0f63c099eb034d227d5bf4c6ac6691))

## [3.204.19](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.18...v3.204.19) (2026-09-22)


### Bug Fixes

* **ui:** a solid success button is white-on-green in light mode ([b92e5a9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b92e5a923eb5df284aad52c02285e9ddb428fcaa))

## [3.204.18](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.17...v3.204.18) (2026-09-22)


### Bug Fixes

* **webside:** the homepage's sideways scroll and the link-blue CTA ([254c30a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/254c30a5ad8ed6fb44ce6db1c6eedcc6b9e709ff))

## [3.204.17](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.16...v3.204.17) (2026-09-22)


### Bug Fixes

* **favourites:** stop refetching an auth-only endpoint for guests ([399b01b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/399b01bdd348fd54c9fc5ff9e14640617707fb43))

## [3.204.16](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.15...v3.204.16) (2026-09-21)


### Bug Fixes

* **account:** render the auth-store tables client-side only ([d3c2f14](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d3c2f14f573a45181225ebdcc962014a2fb80048))

## [3.204.15](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.14...v3.204.15) (2026-09-21)


### Bug Fixes

* **i18n:** two English strings sitting in Greek translation blocks ([ebd8150](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ebd81508337657aa4b3937a413ef6662c95dc0c9))

## [3.204.14](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.13...v3.204.14) (2026-09-21)


### Bug Fixes

* **account:** stop lazily loading the dropdown menu ([03f912c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/03f912c64a95a63b7de636ad8ef1ca85837ab848))

## [3.204.13](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.12...v3.204.13) (2026-09-21)


### Bug Fixes

* **a11y:** name the select menus ([306e149](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/306e149141bc13d5445662955d6f6d15994d0f91))

## [3.204.12](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.11...v3.204.12) (2026-09-21)


### Bug Fixes

* **forms:** stop showing shoppers Zod's developer wording ([c2be0a5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c2be0a5cfa92a7fcb3b5f53ae7d3153dd2572034))

## [3.204.11](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.10...v3.204.11) (2026-09-21)


### Bug Fixes

* **catalogue:** make the items-per-page control actually work ([bd0d8f6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bd0d8f6f5a8214d5fe639157949d68621cab4258))

## [3.204.10](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.9...v3.204.10) (2026-09-21)


### Bug Fixes

* **a11y:** translate the three hardcoded English accessible labels ([ad42258](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ad4225808db4630d9adf47e533160b1df0fb79a6))

## [3.204.9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.8...v3.204.9) (2026-09-21)


### Bug Fixes

* **cart:** buying must not fail in silence ([2bae8c7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2bae8c75b3d9ba94844afa2346299bcf89aaf353))
* **checkout:** only ask ACS to validate an address when the store has ACS ([4eec361](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4eec361d40163a5b09052bc46672ad4f9071e8ec))


### Performance Improvements

* **openapi:** stop shipping the whole generated Zod file to the browser ([ebb8e24](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ebb8e24dc1fc75516ea0c9ea4b6a66583806bc39))

## [3.204.8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.7...v3.204.8) (2026-09-21)


### Bug Fixes

* **account:** the table column, not the page, is what should scroll ([fbd878e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fbd878e540814e5a4b14926042edba471a897320))

## [3.204.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.6...v3.204.7) (2026-09-21)


### Bug Fixes

* **account:** let the content column shrink beside the sidebar ([3c7f1a9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3c7f1a9f4cf0f136941f3c72a8101ccecf4868f4))

## [3.204.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.5...v3.204.6) (2026-09-21)


### Bug Fixes

* **offers:** the copy button is a client capability, not SSR markup ([94658eb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/94658eb13a6b0680d1b29d527de1d9f26bc75c7f))

## [3.204.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.4...v3.204.5) (2026-09-21)


### Bug Fixes

* **ui:** the two dark-mode failures the logged-in sweep measured ([f9e73bd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f9e73bd8fcf5dd5b5f11ad388b0bd415a15d64e3))

## [3.204.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.3...v3.204.4) (2026-09-21)


### Bug Fixes

* **ssr:** provide the SSR viewport width on the client too ([2b27fae](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2b27faef0c99c840eab62175b5688845f97f3afd))

## [3.204.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.2...v3.204.3) (2026-09-21)


### Bug Fixes

* **ui:** put the accent-button rule on `button`, and cover the link variant's states ([d2d6410](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d2d6410b0fd16e0246dff88d5c88cae8d656f4b6))

## [3.204.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.1...v3.204.2) (2026-09-21)


### Bug Fixes

* **ui:** what the logged-in sweep found — placeholders at 2.51, tab filters, and eleven missing titles ([031cc46](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/031cc461fc63c8697649db6049b8d13f633b6e54))

## [3.204.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.204.0...v3.204.1) (2026-09-21)


### Bug Fixes

* **ui:** one rule for accent buttons, using the readable accent ([c0587a7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c0587a7022dd9cd450609e866bef6f54223d6b02))

# [3.204.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.203.5...v3.204.0) (2026-09-21)


### Features

* **i18n:** clear the inline-translation debt, and stop the login page reading as three forms ([13055b2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/13055b29bd58b2362e73ff5379a1c81b7be94b7d))

## [3.203.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.203.4...v3.203.5) (2026-09-21)


### Bug Fixes

* **ui:** a first-class token for the accent as TEXT, and one rule for tinted badges and alerts ([82cb8d9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/82cb8d955828f2912e4b90ccecc81d35ca251499))

## [3.203.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.203.3...v3.203.4) (2026-09-21)


### Bug Fixes

* **ui:** the defects a real page-by-page pass found, and a title for all 46 account routes ([69fc594](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/69fc59465a3f6eb3d6935e6c7bd07dd49268b79d))

## [3.203.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.203.2...v3.203.3) (2026-09-20)


### Bug Fixes

* **ui:** three more accent-as-text pairings the deployed sweep found ([84ebc0e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/84ebc0e0940e424c4d7db3df141fd37d8467f52e))

## [3.203.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.203.1...v3.203.2) (2026-09-20)


### Bug Fixes

* **ui:** stop using fill colours as text, and pair amber with a dark foreground ([5530321](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5530321f03aca5913765c1fe459e9180ceb99d90))

## [3.203.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.203.0...v3.203.1) (2026-09-20)


### Bug Fixes

* **webside:** keep the related-posts arrows inside the carousel ([91601b7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/91601b7fd808e8dfbb34d2521aec4b35bfa258fb))

# [3.203.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.202.11...v3.203.0) (2026-09-20)


### Features

* **i18n:** translate the twelve blocks an English visitor actually meets ([0ac24fd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0ac24fd2b2c976bcd6bfa3e1e02cd23c8b5c7d68))

## [3.202.11](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.202.10...v3.202.11) (2026-09-20)


### Bug Fixes

* **ui:** lift every failing contrast pairing to AA and draw the store's map ([8dc2865](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8dc2865a205e0c04729bbd01fdf1d384ce1c49df))

## [3.202.10](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.202.9...v3.202.10) (2026-09-20)


### Bug Fixes

* **blog:** keep the related-posts arrows inside the carousel ([798954b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/798954b3ab973153c8b8e77ed6730d5dd4c30a6f))

## [3.202.9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.202.8...v3.202.9) (2026-09-20)


### Bug Fixes

* **blog:** stop the related-posts carousel scrolling the page sideways ([6e620bf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6e620bf3b031c3f98523811f56e50356c37c165c))

## [3.202.8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.202.7...v3.202.8) (2026-09-20)


### Bug Fixes

* **loyalty:** do not render the progress hero on a partial summary ([b7dbd3d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b7dbd3d0a85ed63cddc5c0b8dc92f1097d8c941b))
* **offers:** send the language from the homepage band too ([7458184](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/74581848e4be0dc6743356fad74a615e25a312ce))

## [3.202.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.202.6...v3.202.7) (2026-09-20)


### Bug Fixes

* **offers:** send the reader's language to the offers endpoints ([02ee95f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/02ee95f75d34903ae8562fb3363acf408d2c551c))

## [3.202.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.202.5...v3.202.6) (2026-09-19)


### Bug Fixes

* **page-builder:** make the hero arrows visible again ([9d8df17](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9d8df175579e05b1ae9197550c1cc4b080d28001))

## [3.202.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.202.4...v3.202.5) (2026-09-19)


### Bug Fixes

* **i18n:** stop auto-redirecting the root by browser language ([fd2fa99](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fd2fa99598e6835112f9cba2a469f7f005412d00))

## [3.202.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.202.3...v3.202.4) (2026-09-19)


### Bug Fixes

* **product:** keep the buy button above the fold ([2b607d3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2b607d3f4dd090f533e0f24292e36110e3a9316c))

## [3.202.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.202.2...v3.202.3) (2026-09-19)


### Bug Fixes

* **i18n:** stop a single-locale store 404ing its own homepage ([26e7792](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/26e7792c12da0c2c7ef4d018aa634203f3bce32e))
* **ui:** align band content with its heading and hide a one-page pager ([04eb1f6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/04eb1f630b383d37a0502d4c3370c72609e99d6b))

## [3.202.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.202.1...v3.202.2) (2026-09-19)


### Bug Fixes

* **page-builder:** move the hero arrows off the copy ([9dc7c41](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9dc7c41be10ae666f61979e38f132625268d5e61))

## [3.202.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.202.0...v3.202.1) (2026-09-19)


### Bug Fixes

* **page-builder:** render the hero slides the schema has always accepted ([96c9554](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/96c955457e574237ad9bd9440747f17b736c5244))

# [3.202.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.201.4...v3.202.0) (2026-09-19)


### Features

* **demo:** offer the wholesale demo account beside the retail one ([089ca14](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/089ca14e205880168538aafd88a69cf2dcc513f7))

## [3.201.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.201.3...v3.201.4) (2026-09-19)


### Bug Fixes

* **storefront:** finish the rail and wordmark fixes, and guard both rules ([fb84a14](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fb84a14cba0da40d11542c3b4b3abbcebb970f2e))

## [3.201.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.201.2...v3.201.3) (2026-09-19)


### Bug Fixes

* **storefront:** stretch card rails and stop truncating a store's own name ([8ccaaf7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8ccaaf7c3e1fb26a7c8758f50261b78bab6b1ebb))

## [3.201.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.201.1...v3.201.2) (2026-09-19)


### Bug Fixes

* **page-builder:** clip the media-text decoration so phones stop scrolling sideways ([ca94d31](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ca94d31ae41b79c934c534523eed48a5fc920687))

## [3.201.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.201.0...v3.201.1) (2026-09-19)


### Bug Fixes

* **page-builder:** two bands painted their padding around nothing ([3d86454](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3d8645464bcf09284f4a8541c6ca325e094bdbc7))

# [3.201.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.200.0...v3.201.0) (2026-09-18)


### Bug Fixes

* **i18n:** drop the login page from the untranslated-blocks debt list ([7645d75](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7645d752e196a63cfc28a3874a6dbb7f329ebb07))


### Features

* **auth:** publish the demo store's shared account on its login page ([d082c4e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d082c4e88991afd5b6269679c8e35e393b9f5611))

# [3.200.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.199.0...v3.200.0) (2026-09-18)


### Features

* **product:** rebuild the detail page and search, fix the buy button ([f547c88](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f547c88977e2cc5f8d557588fd86f76b11de57e7))
* **products:** rebuild the listing, the card and the filters ([7a32e5c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7a32e5c8528e78af041a57b6cb15104e6e10932a))

# [3.199.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.198.0...v3.199.0) (2026-09-18)


### Features

* **page-builder:** rewrite every section as a band that hides when it is empty ([4ee8fa7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4ee8fa74bb4b2a34e3effaf796aa9516808dbc5f))

# [3.198.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.197.0...v3.198.0) (2026-09-18)


### Features

* **chrome:** a shop's header, footer and tab bar for the default storefront ([248834b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/248834b18c772d21f7c2eff26e70a0b15b196a27))
* **page-builder:** mirror the shop section props and the new default home ([a72518e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a72518e4b17ac0c08f59dccdc434925fbd858af8))

# [3.197.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.196.4...v3.197.0) (2026-09-18)


### Features

* **webside:** freeze today's storefront as the webside variant ([4da4dfa](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4da4dfa2ce2d58e5ba911f815a9477fc30b877ab))

## [3.196.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.196.3...v3.196.4) (2026-09-18)


### Bug Fixes

* **reviews:** forward the review query, drop the fetch nobody read ([94a912d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/94a912dd8dadd37cdfd9d774a7b0761e099c6930))

## [3.196.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.196.2...v3.196.3) (2026-09-18)


### Bug Fixes

* **cookies:** never render the consent banner on the server ([5ce2fbc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5ce2fbcc04a48a312a2d0bf984d9edc97d3fc061))

## [3.196.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.196.1...v3.196.2) (2026-09-18)


### Bug Fixes

* **cache:** recognise the tenant host in every Nitro key family when purging ([3eef74c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3eef74c8860c7fb071e9963bf611d2f7002ea4fd))

## [3.196.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.196.0...v3.196.1) (2026-09-18)


### Bug Fixes

* **legal:** keep the request query out of the fallback canonical ([894e8c6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/894e8c66ee783633b1dd38bd34e482e5fa1c5ae9))

# [3.196.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.195.10...v3.196.0) (2026-09-18)


### Features

* **analytics:** Google Ads conversion tracking on the one Google tag ([3e6d2b2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3e6d2b2da8d220807439504fac097d05f2564dac))
* **legal:** render an untranslated document in the language it exists in ([a1b16ca](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a1b16ca65cd0af09c85ad388f059a969ea38f94d))
* **navigation:** gate operator links as the pages gate themselves ([dda1ca5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/dda1ca5d38707502b89369e9505b814465c5cddc))

## [3.195.10](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.195.9...v3.195.10) (2026-09-17)


### Bug Fixes

* **sitemap:** drop the hreflang alternate for an untranslated locale ([6397617](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/63976173d19ea57ee541a0cbb09d77ce82f262cd))

## [3.195.9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.195.8...v3.195.9) (2026-09-17)


### Bug Fixes

* **sitemap:** drop a legal URL for a locale the document lacks ([fb5e06a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fb5e06a3a6dc0c89b04bffe868ccd25b4e26ec9f))

## [3.195.8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.195.7...v3.195.8) (2026-09-17)


### Bug Fixes

* **sitemap:** gate the layout-driven brand pages per tenant ([04e9e30](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/04e9e30b8cf24bcba67b9dccc75e197623dfc281))

## [3.195.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.195.6...v3.195.7) (2026-09-17)


### Bug Fixes

* **sitemap:** gate the legal routes per tenant instead of excluding them ([01cb981](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/01cb9810aa758c3c592b8d616a9987a7f4f36c0e))

## [3.195.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.195.5...v3.195.6) (2026-09-17)


### Bug Fixes

* **footer:** dedupe any content page the operator already links ([30993ed](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/30993edc488359f2a05fab3c6fcfec1714b246f0))
* **sitemap:** emit legal routes per tenant, not from static discovery ([56ed80c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/56ed80cf8db29a16e55e34cd6340936470e98275))
* **sitemap:** stop excluding /return-policy ([04edf5a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/04edf5a55c41a3a7993ed1d8d1499e4c06033f28))

## [3.195.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.195.4...v3.195.5) (2026-09-17)


### Bug Fixes

* **footer:** stop listing every legal page twice ([1616e94](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1616e9464925e7fddf3fd72fbdc6e37aebf885f1))

## [3.195.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.195.3...v3.195.4) (2026-09-17)


### Bug Fixes

* **legal:** render the returns policy, which the redirect had orphaned ([0f0cda7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0f0cda75d19d599a1e9089e8a31f6709866e353e))

## [3.195.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.195.2...v3.195.3) (2026-09-17)


### Bug Fixes

* **legal:** await the document before deciding it is missing ([59803fc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/59803fcff0c126c1e8f9e30b1c42a3165ed3b122))
* **legal:** render the tenant's own document, on one url, with a real toc ([bedd40d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bedd40d3f5779679465c3d1bc95422c387804259))

## [3.195.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.195.1...v3.195.2) (2026-09-16)


### Bug Fixes

* **ssr:** forward the edge proof header to Django ([884be55](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/884be558fc29614e33716153fccca492a8d280ef))

## [3.195.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.195.0...v3.195.1) (2026-09-15)


### Bug Fixes

* **product:** stop asking for offers a store has switched off ([2dbf427](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2dbf42752827a97a0c512f85e9a376737978d091))

# [3.195.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.194.6...v3.195.0) (2026-09-15)


### Bug Fixes

* **i18n:** drop CouponInput from the untranslated-blocks debt list ([756fa7d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/756fa7dc52a540978ba4cd87d1744cc48f6af04a))


### Features

* **promotions:** show offers on the product page and pre-judged coupons at checkout ([652128d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/652128da37c1b94fc13878d40be415620b1f0351))

## [3.194.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.194.5...v3.194.6) (2026-09-14)


### Bug Fixes

* **csp:** allow Stripe 3-D Secure and Google One Tap ([579e071](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/579e071ed2a2d568b37320ee9485a711ac40a4e6))

## [3.194.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.194.4...v3.194.5) (2026-09-13)


### Bug Fixes

* **checkout:** drop the duplicate order-created toast ([39a3a3c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/39a3a3ce0dab9468488c3efe569628345e5c9373)), closes [#286](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/286)

## [3.194.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.194.3...v3.194.4) (2026-09-12)


### Bug Fixes

* **checkout:** release the removal of the shipping-choice note ([d9a4eb9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d9a4eb969e56197cd735bca21f0e6c85949f46d2))
* **checkout:** ship the removal of the shipping-choice note ([d09af9b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d09af9b04d66a41c13a469274e682ea6b5fd2a4c))


### Reverts

* **checkout:** drop the note naming payment methods a shipping choice rules out ([cf0c28f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cf0c28f2640fd1eae2a86acd8d902cd10f5d8865))

## [3.194.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.194.2...v3.194.3) (2026-09-11)


### Bug Fixes

* **csp:** stop blocking Google Ads conversion tracking ([215f070](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/215f0703f069c4b1c36fe5cd9faf69fdfb9147ae))

## [3.194.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.194.1...v3.194.2) (2026-09-11)


### Bug Fixes

* **forms:** make the focus on the failing field actually stick ([2a0065b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2a0065bf7c57d8719d1873b4523da103f845dacc))

## [3.194.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.194.0...v3.194.1) (2026-09-11)


### Bug Fixes

* **forms:** focus the failing field a frame later, so the focus survives ([3a05a17](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3a05a17638b18592ec67286f2435aa0f361422a0))

# [3.194.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.193.0...v3.194.0) (2026-09-11)


### Bug Fixes

* **blog:** sign comments with the person's name, not the generated handle ([f6b143c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f6b143c85c51042313330196e71c32af6e3c5baa))
* **checkout:** locker modal height on mobile, and a way out when it never loads ([b98c9df](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b98c9df8af32cb7b8cac67876f4867c61feab9eb))
* **checkout:** open on a shipping method the store actually offers ([6cedb32](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6cedb323945a723ba0e232bed295fb9eae70c7d8))


### Features

* **forms:** take the shopper to the first field that failed ([e6bfc7e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e6bfc7e92f4571d14e185f59d6b5d74d6c13050f))
* **ui:** show that a tap registered ([65bdad0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/65bdad01e890590d048726e33f36a62ab669bdd2))


### Performance Improvements

* **content-pages:** report an unpublished page as absent, not as a fault ([b673d63](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b673d6351228841c20f7a75663baac130ef59cd2))

# [3.193.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.192.1...v3.193.0) (2026-09-11)


### Bug Fixes

* **cart:** label the catalogue markdown line as already included in the prices ([1dd7844](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1dd7844e71dda23f4c8a94ab60b6b28104033462))
* useless padding ([88677c6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/88677c6ea33441ab04d60403f3b63475c6ef2c30))


### Features

* **cart:** show which offers applied and credit a coupon only what it earned ([0893d38](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0893d38fad6eda572b4fc1124c5414cd07a6f6bc))

## [3.192.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.192.0...v3.192.1) (2026-09-11)


### Bug Fixes

* **blog:** extend short post meta descriptions with the article opening ([51d02ec](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/51d02ecc3e3627fc525cfed5f699814ac44cc262))

# [3.192.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.191.0...v3.192.0) (2026-09-11)


### Features

* **recommendations:** carry the strip impression on add-to-cart ([13c1d82](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/13c1d821815afd12cbcece677d954d33c966bae7))

# [3.191.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.190.0...v3.191.0) (2026-09-11)


### Bug Fixes

* **robots:** error pages answer noindex; document evlog's JSON error negotiation ([ed7d437](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ed7d43712a9b5fa5215d31aa5216e6246b256b56))
* **seo:** emit hreflang only for the locales the tenant serves ([ece29bd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ece29bdaaa091442fea5ae52f49927b05a190a9f))


### Features

* **page-config:** apply the operator's SEO title and description ([479db08](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/479db08179065a4c2061222f47d85a551ead5293))


### Performance Improvements

* **settings:** one settings read per render, coalesced same-key fetches ([28422b7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/28422b79ac033bc713c41e7cb171be299bf23cdf))

# [3.190.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.189.0...v3.190.0) (2026-09-11)


### Bug Fixes

* **settings:** restore server/api/settings/get, swept into the previous commit by a staged deletion ([1216bcb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1216bcb6e0636b141c4b495adaa52527fdcca048))


### Features

* **product:** suggestion strip as compact tiles, in the shape shoppers already know ([81f5246](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/81f5246e5f85daadf39cdb8a8831be0a0ddc2b9d))

# [3.189.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.188.2...v3.189.0) (2026-09-10)


### Features

* **product:** suggestion strips on the product page, out of stock and the cart ([44bd421](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/44bd421d6f9d7ca2e240820224e1da2bfa1f90bf))

## [3.188.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.188.1...v3.188.2) (2026-09-10)


### Performance Improvements

* **images:** stop sending trimThreshold=5 to the media stream by default ([#23](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/23)) ([6b23f10](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6b23f10689ba645ec17a18af3bd7c4803b4ce77e))

## [3.188.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.188.0...v3.188.1) (2026-09-10)


### Bug Fixes

* **head:** asset-origin preconnect hints at runtime, per tenant ([5862ea0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5862ea0c53390259a22a5153531cdbf75f2d0422))

# [3.188.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.187.2...v3.188.0) (2026-09-10)


### Features

* **tenant:** platform storefront and SEO attribution come from the Tenant row, not env ([10b4b76](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/10b4b768b926426659aa631ceba90eb92b08753e))

## [3.187.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.187.1...v3.187.2) (2026-09-10)


### Bug Fixes

* **checkout:** put payment instructions behind a disclosure ([c52cd64](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c52cd647dfc06e6f0e0c9fc0d20769c5f2d7d4a1))

## [3.187.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.187.0...v3.187.1) (2026-09-10)


### Bug Fixes

* **tenant:** keep the platform tenant's identity and data out of other tenants' pages ([04c7798](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/04c779825b14358a54894114f4afd888c5ea7769)), closes [#1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1)

# [3.187.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.186.6...v3.187.0) (2026-09-10)


### Features

* **checkout:** let the delivery step name the payment it unlocks ([6eb08b2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6eb08b2240eb882b31cca5b68832982aaeb9c685))

## [3.186.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.186.5...v3.186.6) (2026-09-09)


### Bug Fixes

* remove useless icon from form fields ([bfe583d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bfe583d4dda19b9b7a063383c5bd82651e095050))

## [3.186.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.186.4...v3.186.5) (2026-09-09)


### Bug Fixes

* **checkout:** show pay-way copy, and price the fee like the backend ([f30a2e7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f30a2e773e6fbc1b92a232a889f24a19ea243a22))

## [3.186.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.186.3...v3.186.4) (2026-09-09)


### Bug Fixes

* **pixel:** send ChatGPT Ads events in the format OpenAI accepts ([9231ed7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9231ed74a2a5ffe1333d2bbb297794f7c1ce6553))

## [3.186.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.186.2...v3.186.3) (2026-09-09)


### Bug Fixes

* **cache:** delete the cache namespaces superseded builds leave behind ([5b6f229](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5b6f229514a9b8356647d7d5707876e7ed00ef99))

## [3.186.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.186.1...v3.186.2) (2026-09-09)


### Bug Fixes

* footer UI ([69c6003](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/69c6003ae985bf4973bd2bec18f4498fc308fef3))

## [3.186.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.186.0...v3.186.1) (2026-09-09)


### Bug Fixes

* **docker:** copy scripts before install, so the image actually builds ([7f7deee](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7f7deeedb24c05ebce324a5bbb84db04c759ce03))

# [3.186.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.185.1...v3.186.0) (2026-09-09)


### Bug Fixes

* **order:** show the payment method the shopper chose, not the gateway code ([15d6a57](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/15d6a5772067b76f783fc73cb9a716b2d81fce2d))


### Features

* **blog:** author page, and a byline that is visible and links to it ([4503dc2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4503dc2f04c7b321ffa3ac79f25e950c81a68f44))

## [3.185.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.185.0...v3.185.1) (2026-09-09)


### Bug Fixes

* **deps:** align @intlify/* with the pinned vue-i18n ([76db81c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/76db81c2d2247d836132405808b98d1733cd41ed))
* **i18n:** narrow $routeBaseName for vue-router 5.3 symbol keys ([afbc845](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/afbc8451f9f4fb20b4162402700a6fa31c1e2918))

# [3.185.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.184.0...v3.185.0) (2026-09-09)


### Features

* **i18n:** give BOX NOW PAY ON THE GO its own checkout label ([3dc865d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3dc865dad3f6c097f41b67843f8a15cb3fbd985c))

# [3.184.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.183.0...v3.184.0) (2026-09-09)


### Bug Fixes

* **cart:** title beside the thumbnail, remove button bottom-right ([8475275](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8475275c416bd3b9d7b4e323cd579863c025c568))
* **checkout:** show a collect-on-delivery order a green panel, not a payment warning ([840a762](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/840a762c39c3a29acb8dde9cfbb78c5878cf4ce0))
* **content:** render embedded video in rich text, and sanitise the one surface that never was ([8416043](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8416043ff73bb2c7b7f9a275568ab8d5dfc7ca2f))
* **deps:** raise override floors for four HIGH advisories ([26989fe](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/26989fe032762b75e44c3b59d61cae7e8f876b83))
* **footer:** bring the mobile accordion down to the desktop type scale ([fce964b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fce964becebab3392a11657d508131b6ef03b356))


### Features

* **analytics:** install the ChatGPT Ads conversion pixel ([cc72243](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cc72243944b57646c90194f4898d3c12787f2dcd))
* **blog:** show the post dates, and set long-form body copy two steps larger ([da0f084](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/da0f0844a96ff20a67cbc1380bd4fa4ba54ddce0))
* **forms:** unify text forms on the change-password pattern ([805ed06](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/805ed0603d51acaa94a7c9b1222143d5436155ae))

# [3.183.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.182.7...v3.183.0) (2026-09-08)


### Features

* **contact:** upload tender documents from the contact form ([cbd2a2e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cbd2a2e9a2c6137fe15313142bfdf0c8b916b5bf))

## [3.182.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.182.6...v3.182.7) (2026-09-08)


### Bug Fixes

* **sections:** the closing band's padding, measured across all four boards ([bb7be5f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bb7be5f05030867f7f0a291d0677ab0fe1728de1))

## [3.182.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.182.5...v3.182.6) (2026-09-08)


### Bug Fixes

* **audit:** read a band's ground as sRGB, not as OKLCH digits ([5852776](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5852776847718f7953ac5a89251dc865e1ee8591))

## [3.182.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.182.4...v3.182.5) (2026-09-08)


### Bug Fixes

* **pages:** a builder page's title tag in the reader's own language ([4302437](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4302437a1239fb28db6ead8445f3ec717f40b501))

## [3.182.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.182.3...v3.182.4) (2026-09-08)


### Bug Fixes

* **icon:** bundle the icons SSR needs, and tell the two validation faults apart ([abf7e86](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/abf7e862872de9db4b8fdc3c92fe803efe3481c4))
* **server:** name the host that failed to resolve, and harden the issue digest ([db2e68e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/db2e68ee7b47d8d244ce3d7fc2b8096782264877))

## [3.182.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.182.2...v3.182.3) (2026-09-08)


### Bug Fixes

* **sections:** give the homepage its h1 back ([c709f9a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c709f9a03bc25479d890412a78977ca15bf5ae98))

## [3.182.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.182.1...v3.182.2) (2026-09-08)


### Bug Fixes

* **sections:** the contact card does not print its own city twice ([6497b89](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6497b89140aff6784e31324c2fb3e5ecace6a8c3))

## [3.182.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.182.0...v3.182.1) (2026-09-08)


### Bug Fixes

* **sections:** let the timeline paint either page surface ([1bf9134](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1bf91341917af120403b28ea8c76568e9bbc645e))

# [3.182.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.181.1...v3.182.0) (2026-09-08)


### Features

* **sections:** the selector band in the two shapes the inner pages need ([32a9896](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/32a98961463cacdbfa761dfcd6e5e49e28509777))

## [3.181.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.181.0...v3.181.1) (2026-09-08)


### Bug Fixes

* **sections:** the grounds and the rhythm the artboards actually use ([0f024ff](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0f024ff4ae36bde893e688de1d538eb9462cc2cc))

# [3.181.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.180.0...v3.181.0) (2026-09-08)


### Features

* **sections:** the manufacturer cards and the contact page, as one band each ([a368856](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a36885675cb1fe675605a9d2c5d49be9bd46c391))

# [3.180.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.179.0...v3.180.0) (2026-09-08)


### Features

* **sections:** the project register, and keep a gated surface out of the sitemap ([b03fba8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b03fba87096640bebddca6a1e982b965b0b747b2))

# [3.179.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.178.0...v3.179.0) (2026-09-07)


### Features

* **middleware:** gate the catalogue surface ([7036fc4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7036fc453022bfd0f0fb6c27e00fa38683937ee6))

# [3.178.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.177.0...v3.178.0) (2026-09-07)


### Bug Fixes

* **cache:** namespace the route cache by build id ([33a1379](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/33a1379910aed8f33b633212fd3a7cb21373ec92))


### Features

* **sections:** the DeSET page's four bands ([1096427](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1096427a10755f9b5ccce65fa6b31ccd4a2b63ed))

# [3.177.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.176.2...v3.177.0) (2026-09-07)


### Features

* **sections:** the page hero every inner page opens with ([82da405](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/82da4055a02f5ad970b34c22267be41666fde7e5))

## [3.176.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.176.1...v3.176.2) (2026-09-07)


### Bug Fixes

* **cart:** stop bootstrapping a cart on stores that have none ([108d604](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/108d6041d4eea1c862d72893efae812b3db94156))

## [3.176.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.176.0...v3.176.1) (2026-09-07)


### Bug Fixes

* **i18n:** /en was unreachable for a browser that prefers Greek ([fff61a7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fff61a751241a1207652bc10d039d72c539b5fa7))

# [3.176.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.175.0...v3.176.0) (2026-09-07)


### Features

* **sections:** the mobile artboards' own treatments ([1a161e6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1a161e6778c1e0c374f26b7eb9bbdac55b358b83))

# [3.175.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.174.0...v3.175.0) (2026-09-07)


### Features

* **sections:** the Εμπειρία band ([339115c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/339115c9b5b015d0bc2cffef7b393b25b67941e3))

# [3.174.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.173.0...v3.174.0) (2026-09-07)


### Features

* **sections:** Ειδίκευση, Δραστηριότητες, the principle and the ask ([853c749](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/853c7492290b7f22eac895a8b194331a81bdd267))

# [3.173.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.172.0...v3.173.0) (2026-09-07)


### Features

* **sections:** Δelta Σigma's DeSET band ([b8847d6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b8847d665c171508bc9fad3870013ceaac139fab))

# [3.172.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.171.0...v3.172.0) (2026-09-07)


### Features

* **sections:** Δelta Σigma hero and partner strip, on a full-bleed shell ([f30deb9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f30deb959670076f16b36a3bf024297a97ac679e))

# [3.171.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.170.2...v3.171.0) (2026-09-07)


### Features

* **chrome:** per-tenant navbar and footer, built to Δelta Σigma's artboards ([ee13654](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ee13654575e0a85d2a46eb0746cba0faac2f97de)), closes [#1E293B](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1E293B) [#94A3B8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/94A3B8)

## [3.170.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.170.1...v3.170.2) (2026-09-07)


### Bug Fixes

* **i18n:** read the locale from the route in the middleware, not useI18n ([69ce59b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/69ce59b60b5a8c9bc555b64995e4246b0a0183a8))

## [3.170.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.170.0...v3.170.1) (2026-09-07)


### Bug Fixes

* **sitemap:** read the locale prefix the same way in both gates ([7c00f0f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7c00f0f3eee82dd23811fe7d7718a5fa179ee59d))
* **sitemap:** stop advertising locales a tenant does not serve ([666ad9a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/666ad9a6b3e2b98b6ae74faedf7c25ea3cd2c4d7))

# [3.170.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.169.0...v3.170.0) (2026-09-07)


### Features

* **i18n:** translate the public component messages, and guard the parity ([d28fe7a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d28fe7af26e13053d2489792d50ce29deba6e8c9))

# [3.169.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.168.0...v3.169.0) (2026-09-07)


### Features

* **page-config:** send the locale with the layout and menu requests ([9e1e2a8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9e1e2a8b1f207f50907c297ba7681915793ca120))

# [3.168.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.167.0...v3.168.0) (2026-09-07)


### Bug Fixes

* **i18n:** clamp locale DETECTION to the tenant, not the platform list ([0c7baed](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0c7baedc3c1e65ac0c0c8fca505c3ffc6f587cce))


### Features

* **i18n:** enable English, gated per tenant ([c3d9b90](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c3d9b90dc843593e4c9daf99920e263115f7d3e2))

# [3.167.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.166.2...v3.167.0) (2026-09-07)


### Features

* **theme:** add a fontMono token and the IBM Plex Sans / JetBrains Mono faces ([05482fa](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/05482fad43080a5224f8a543c1592a7082b3f52b))

## [3.166.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.166.1...v3.166.2) (2026-09-06)


### Bug Fixes

* **user:** the byline no longer carries an account record, or an email ([1e9de68](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1e9de682bdbbf4cd50aa67a569efedf00f865088))

## [3.166.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.166.0...v3.166.1) (2026-09-02)


### Bug Fixes

* **page-config:** treat an absent layout as cached data, not an error ([2378985](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2378985a06849d54ea182e425494c39a8ca2109c))

# [3.166.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.165.2...v3.166.0) (2026-09-01)


### Features

* **categories:** carry mainImagePath through the generated contract ([bf1efc5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bf1efc569600d38ce1b3ab33d06246ec61532ea9))
* **offers:** public offers page for the store's live promotions ([4ffa4bb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4ffa4bbc65cb1e34f98be61a33fa2fcddaf0e2c9))

## [3.165.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.165.1...v3.165.2) (2026-08-31)


### Bug Fixes

* **b2b:** hide loyalty surfaces on wholesale carts ([e215c13](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e215c1383497705a13392e3b76d460a3a8cffcfe))
* **orders:** show the price paid, not today's catalog price ([33c0bb4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/33c0bb490653fec9a06655e7676f261968150761))

## [3.165.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.165.0...v3.165.1) (2026-08-31)


### Bug Fixes

* **server:** keep internal Django calls immune to SECURE_SSL_REDIRECT ([946069b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/946069b5e966592cc113bc7aab3096196ff3732b))

# [3.165.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.31...v3.165.0) (2026-08-31)


### Bug Fixes

* **e2e:** kill the orphaned nuxi dev child on Windows teardown ([3d0f14c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3d0f14cd531d74954400304448c6a163c95dad3d)), closes [nuxt/test-utils#948](https://github.com/nuxt/test-utils/issues/948)


### Features

* **b2b:** wholesale program storefront and invoice checkout upgrade ([fde60da](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fde60da65760fe0b009d4d257b3bd7204e1ec4e6))

## [3.164.31](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.30...v3.164.31) (2026-08-30)


### Bug Fixes

* **blog:** route comments and replies pagination through the Nuxt proxy ([8ba2167](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8ba21679db826c1e07e11d51c846e2eb794ebe30))

## [3.164.30](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.29...v3.164.30) (2026-08-30)


### Bug Fixes

* **ui:** checkout item row layout and dead attrs ([ddb9955](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ddb9955b7ac7d806c9f07a248d258871b9a32462))

## [3.164.29](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.28...v3.164.29) (2026-08-29)


### Bug Fixes

* **seo:** write real descriptions for the thin listing and brand pages ([b9ba369](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b9ba3695b0b8c7549862a4981cef7cdabd630bab))


### Performance Improvements

* **hints:** preload only the entry closure, not rendered chunks ([6b6a6fc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6b6a6fc0f47e1b1f2741981c45a4eb8670a81c4b))

## [3.164.28](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.27...v3.164.28) (2026-08-29)


### Bug Fixes

* **seo:** give thin page titles something to say ([f8f9ba7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f8f9ba710f2149a47b2f7193e066ca0b53e16d70))
* **seo:** keep the shared listing titles tenant-neutral ([cdffc53](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cdffc5391a444b1822ba913fefa10ea82821418c)), closes [#2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/2)
* **sitemap:** 301 the pre-`sitemaps:false` sitemap URLs ([e5d33cb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e5d33cbecfd7e87b0ac02ac768bff37a85cde91a))


### Performance Improvements

* **analytics:** load gtag on first interaction instead of hydration ([8c2b573](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8c2b5732263b1e226f36372dc78dd61b7d1cd0d0))

## [3.164.27](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.26...v3.164.27) (2026-08-29)


### Performance Improvements

* **chunks:** consolidate the entry graph via rolldown codeSplitting ([caaccd7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/caaccd7d359ac738a2f8d020d79fb7a8c5b9019e))

## [3.164.26](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.25...v3.164.26) (2026-08-29)


### Performance Improvements

* **eager:** curate icon client bundle, drop the i18n message compiler ([a95fcba](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a95fcba660a205755f265e0f207d92bf2d4298e9))

## [3.164.25](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.24...v3.164.25) (2026-08-29)


### Bug Fixes

* **a11y:** drop redundant prefixes from image alt text ([8bbbfe6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8bbbfe6c26c1478ba6d4ceeee5b2c5e45cb4bfc1))
* **seo:** never emit an empty meta description ([42cd9f2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/42cd9f25ecf2e1c3fa1558fbacc0555ad6d618bd))


### Performance Improvements

* **ssr:** cache blog and catalogue pages with SWR ([53f1b79](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/53f1b79f26b4e0540b7228a49da1f96475aca70c))

## [3.164.24](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.23...v3.164.24) (2026-08-29)


### Performance Improvements

* **payload:** stop shipping blog post bodies in list responses ([77b3397](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/77b3397c730b3e81bb876a4f044bba26690e2a37))

## [3.164.23](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.22...v3.164.23) (2026-08-29)


### Performance Improvements

* **header:** replace UHeader with its rendered static markup ([8406497](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/84064972d18a2b950b24939c63a90fc1237c66f1))

## [3.164.22](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.21...v3.164.22) (2026-08-29)


### Performance Improvements

* **entry:** make error.vue a thin shell around a lazy ErrorScreen ([96659a8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/96659a8d0094b2d8b785fdfe0e3dedfb573cefa9))

## [3.164.21](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.20...v3.164.21) (2026-08-29)


### Performance Improvements

* **page-builder:** validate section props at the server proxy, not the client ([a0f517f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a0f517f59f116f85867c51fa23835342ea906fe5))

## [3.164.20](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.19...v3.164.20) (2026-08-29)


### Performance Improvements

* **entry:** import only the active @nuxt/ui locale ([a2c3a90](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a2c3a90e3649575f9bf8af91878da2f0ea8bf003))

## [3.164.19](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.18...v3.164.19) (2026-08-29)


### Bug Fixes

* **seo:** tenant-gate static sitemap routes, de-orphan category pages ([3fe037f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3fe037f059b71010519348d04359dd58a62ab62b))
* **sitemap:** drop the over-wide type predicate on gated routes ([7f35443](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7f354431e59360444a42393084d4e427b72570a4))

## [3.164.18](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.17...v3.164.18) (2026-08-29)


### Performance Improvements

* **critical-js:** restore core modulepreloads, keep section pruning ([fee83b7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fee83b75d575247070f74f05154fd6f91a8e2631))

## [3.164.17](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.16...v3.164.17) (2026-08-29)


### Performance Improvements

* **critical-js:** drop all modulepreloads, evict zod from the eager graph ([d408a0b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d408a0bde4c677dce2bf4d124925f434138bc1c8)), closes [angular-cli#27490](https://github.com/angular-cli/issues/27490)

## [3.164.16](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.15...v3.164.16) (2026-08-29)


### Performance Improvements

* **fonts:** constrain tenant font-face emission to renderable faces ([12dc43d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/12dc43dda8d1b8e7bb528a09d0935c02916539b8))

## [3.164.15](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.14...v3.164.15) (2026-08-28)


### Performance Improvements

* **critical-path:** prune resource hints, scope leaflet css to the map ([243ddb5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/243ddb5c7d7be5be1d02ef037db2f6f1b1a2f768))

## [3.164.14](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.13...v3.164.14) (2026-08-28)


### Bug Fixes

* **cache:** read ssr width from the varied x-device-class header ([a00651e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a00651e6a99f6b5fb0d007d9ca0f1a45f64fdbf6))

## [3.164.13](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.12...v3.164.13) (2026-08-28)


### Bug Fixes

* **cache:** key cached SSR routes by device class ([909c290](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/909c290af65a15564ff0ea4bd38e56b854bd6339))

## [3.164.12](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.11...v3.164.12) (2026-08-28)


### Bug Fixes

* **cache:** render swr-cached routes anonymously ([763d792](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/763d7929c7e814707fadbd9fc454f566d942bdb8))


### Performance Improvements

* **home:** swr-cache the homepage and lazy-hydrate page sections ([49d3918](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/49d3918e9af987eb4dd795503d7e8f2ae8d65f82))

## [3.164.11](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.10...v3.164.11) (2026-08-28)


### Performance Improvements

* **ssr:** cache settings lookups, webp hero, scoped leaflet css ([2f6a81a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2f6a81ad21af1048c995d7c81bf9cb3dd13673e8))

## [3.164.10](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.9...v3.164.10) (2026-08-28)


### Bug Fixes

* **csp:** alias zod to jitless wrapper in browser builds ([0c64f73](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0c64f733d399b621b3c23289b985f07109b16e5e))

## [3.164.9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.8...v3.164.9) (2026-08-28)


### Bug Fixes

* **csp:** set zod jitless at module scope, order plugin first ([d45ccfc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d45ccfc2d604f3e22ba3525f4f8650be5c990a83))
* **ui:** bring the last pages onto the shared content frame ([1ff6d4e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1ff6d4e0f041e1011e0d7977b1e894d28e102194))

## [3.164.8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.7...v3.164.8) (2026-08-28)


### Bug Fixes

* **csp:** pin zod to jitless mode ([6e15107](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6e15107ecd27cbe64192da71ba58b9d2071b15a0))

## [3.164.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.6...v3.164.7) (2026-08-28)


### Bug Fixes

* **sections:** left-align the story timeline with its heading ([28ab667](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/28ab667ae1e23ceef9cfdd86ce99a3c585494fe8))

## [3.164.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.5...v3.164.6) (2026-08-28)


### Bug Fixes

* **ui:** one content frame for every page ([3eb3934](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3eb39340e4bc3070c1685a672b75d0868deef97d))

## [3.164.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.4...v3.164.5) (2026-08-28)


### Bug Fixes

* **perf:** rewrite ipx cache-control at setHeader time ([d1f6196](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d1f6196aac28a4b2228f897d399e3f7a54ae37e9))

## [3.164.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.3...v3.164.4) (2026-08-28)


### Bug Fixes

* **perf:** immutable cache-control on ipx responses via beforeResponse ([0a5f629](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0a5f629ff3d92632a5b33f9a81adedbb012c776e))

## [3.164.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.2...v3.164.3) (2026-08-28)


### Bug Fixes

* **tenant:** per-request i18n baseUrl, honest manifest icons, stable logo box ([c663f18](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c663f185c31fcc9c6f0e8de0ca464aa240369906))

## [3.164.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.1...v3.164.2) (2026-08-28)


### Bug Fixes

* **sections:** stretch faq/timeline wrappers inside grid parents ([e0b67b6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e0b67b6aa001c250a227abe306fae3725652b374))

## [3.164.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.164.0...v3.164.1) (2026-08-28)


### Bug Fixes

* **sections:** full-width accordion/timeline inside grid parents ([6406b92](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6406b9224b07abf94487a21fe2d82f41012d867a))
* **theme:** ipx fit=inside for tenant logo resize ([b93bb24](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b93bb241e431c1c439ba63f179e14b9481bbaba8))

# [3.164.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.163.0...v3.164.0) (2026-08-28)


### Features

* **theme:** luminance-derived on-secondary text, IPX for same-origin tenant assets ([653d2e7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/653d2e754d7c9c37342953af19c12b3ec8710ea2)), closes [#2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/2)
* **ui:** logo fit-box, breadcrumb-first bands, section rhythm, timeline + FAQ sections ([dc000da](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/dc000da4c08eb30bde47b7030a3e7a7bbb02b909))

# [3.163.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.162.0...v3.163.0) (2026-08-28)


### Features

* **chrome:** blog empty state, themed error page, cart gate, display-font titles ([fa3ed2a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fa3ed2a27bbb825dc1b3150ac301aa33b61ce880)), closes [#2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/2)

# [3.162.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.161.1...v3.162.0) (2026-08-28)


### Features

* **navbar:** drive desktop navigation from operator-configured menu ([b0c7d95](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b0c7d95c07beca8249f353a5eef1ab9bd505e742))
* **sections:** business hours, location map, LocalBusiness schema.org ([0b083bd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0b083bd3eaaefeb69d8ae24799b20b5d0cdea71a))
* **sections:** marketing section kit, display font token, tri-thread signature ([5bb8f5d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5bb8f5d53942d00ade97eb36f03a27bac32c6692)), closes [#2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/2)
* **theme:** dark-mode palettes, secondary scale, liked/accent-dark tokens ([31a54a0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/31a54a0ec925f42496b58b69729e4c9aaf63a5a3)), closes [#FF00BD](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/FF00BD)

## [3.161.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.161.0...v3.161.1) (2026-08-27)


### Bug Fixes

* **legal:** require more than a name before publishing an identity ([3f07d23](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3f07d23b354a3ea9de469b474f8724701e44bb26))

# [3.161.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.160.4...v3.161.0) (2026-08-27)


### Bug Fixes

* **test:** repair the e2e tenant fixture and guard it against drift ([4fdc487](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4fdc487fdb87f669c2306cb6086560a960b30316))


### Features

* **legal:** publish the merchant's legal identity in the footer ([4881171](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4881171f068cb2ccab1536ba7c0c7dee7b299485))

## [3.160.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.160.3...v3.160.4) (2026-08-27)


### Bug Fixes

* **legal:** state the Brussels I art. 18 forum rule in both directions ([5e7247c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5e7247c448c376a32b76a86e4a1887e2cdab3b15))

## [3.160.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.160.2...v3.160.3) (2026-08-27)


### Bug Fixes

* **legal:** let a merchant's own legal pages replace the platform text ([2aa47f8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2aa47f872c5a0b9066d8c3cb8f0b6b03d0cb1b89))

## [3.160.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.160.1...v3.160.2) (2026-08-26)


### Bug Fixes

* minor cart UI improvement ([a9ab9af](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a9ab9af69f691b94ac1055f86979e74b986f046e))

## [3.160.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.160.0...v3.160.1) (2026-08-26)


### Bug Fixes

* **storefront:** gift row overflowed the summary; richer gift-cards desktop layout ([3b28606](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3b286069d51b520f91c6b3cf09dfc3d79152a186))

# [3.160.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.159.0...v3.160.0) (2026-08-26)


### Features

* **storefront:** gift-card discoverability, real gift-item rows and checkout thumbnails ([2c10f2f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2c10f2f78676331aeb4c062260d634965e207975))

# [3.159.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.158.0...v3.159.0) (2026-08-25)


### Features

* **storefront:** merchant gates for reviews, comments, favourites, newsletter, feedback and alerts ([21dd4c6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/21dd4c6849e54f270a58efd727d28618ac57bddd))
* **storefront:** merchant UI toggles replace preview-mode feature gating ([579334e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/579334e8198e0f262eb89d8c9e3b224fd37cc404))

# [3.158.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.157.1...v3.158.0) (2026-08-25)


### Bug Fixes

* **e2e:** add the new tenant feature flags to the SWR probe fixture ([be05679](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/be056799738b7dabdd0b878f187f7c29f0b24a89))


### Features

* **checkout:** coupon codes and gift-card redemption across the storefront ([6249817](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/62498179cc3443ee97c61638e500acb00bbeddb7))
* **checkout:** Viva gift-card purchases, loyalty-priced intents and promotion teasers ([a8c6f68](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a8c6f68bdb870bcbf3eb3a9f940205cd3b6b239d))

## [3.157.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.157.0...v3.157.1) (2026-08-25)


### Bug Fixes

* **sitemap:** disable XSLT stylesheet to fix blank page ([5728db4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5728db43c4dbc2892b4fdb37724523c97665249f))

# [3.157.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.156.0...v3.157.0) (2026-08-24)


### Features

* **feedback:** link the feedback page from the footer ([deba6bc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/deba6bc97748df00059ec151b441389529deb6c2))

# [3.156.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.155.0...v3.156.0) (2026-08-24)


### Features

* **feedback:** add storefront feedback form page ([eb339bc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/eb339bc89b087339fb418fb6fe829133206add7f))

# [3.155.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.154.0...v3.155.0) (2026-08-24)


### Features

* **content-pages:** add per-tenant CMS ContentPage detail + footer links ([e586737](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e586737f164b8ea0ad496a58e61375b2d9d3f551))

# [3.154.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.153.4...v3.154.0) (2026-08-24)


### Features

* **products:** wire up product-reviews display + write/edit modal on PDP ([3f62109](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3f621095c39f737871aef26452d8a8152b7032ec))

## [3.153.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.153.3...v3.153.4) (2026-08-24)


### Bug Fixes

* **products,loyalty:** mobile filter drawer + NaN-safe loyalty settings ([1f4a343](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1f4a34329b70cd14dc435653472219fd49039974))
* **products:** apply the category filter on category landing pages ([51517bd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/51517bd592eeb3a65824840d2e30d1c86cc303cb))

## [3.153.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.153.2...v3.153.3) (2026-08-24)


### Bug Fixes

* **sitemap,rss:** emit image URLs on the tenant's own asset host ([7d95fd0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7d95fd0315a9be4653f349a711d898520817a3d8))

## [3.153.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.153.1...v3.153.2) (2026-08-23)


### Bug Fixes

* **cache:** revive and tenant-scope the admin cache purge ([3fb0267](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3fb0267baf0226b008e347df788983ba633ddefa))

## [3.153.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.153.0...v3.153.1) (2026-08-22)


### Bug Fixes

* **checkout:** manual submit during the retry window re-created the deadlock ([103131b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/103131b054fe0a21dcf8657a0904a5fe247f2e5b))

# [3.153.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.152.2...v3.153.0) (2026-08-22)


### Features

* **account:** gate "My reviews" on a per-tenant setting, delete the help stub ([52d3531](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/52d35310402e9a0d852a8b0f416bdff037aeeced))

## [3.152.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.152.1...v3.152.2) (2026-08-21)


### Bug Fixes

* **cache:** skip cache writes with a non-positive TTL ([a1f8ec3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a1f8ec32bd6f9d2248b2f82a3a0f5c88d702f38c))

## [3.152.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.152.0...v3.152.1) (2026-08-21)


### Bug Fixes

* **tenant:** treat network-level resolve failures as transient, not a missing store ([7680120](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/768012033146b4df3be079c45e23a565b0186742))

# [3.152.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.151.1...v3.152.0) (2026-08-20)


### Bug Fixes

* **analytics:** bundle:false on the wrapper pixel registrations too ([5bffc8e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5bffc8ee559bea3a1220e43bfdfeb60ee84daa87))
* **analytics:** never bundle analytics scripts into the shared image ([dd3ef36](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/dd3ef36cea342c2e3506f267daa7de737e57dc85))
* **builder,blog:** drop the empty-section grid slot, gate blog favourites ([63c1d0d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/63c1d0dd5b4200eb9d8911bfd860c22678d4aa93))
* **builder:** await usePageConfig, or the 404 guard fires on every render ([91cdff9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/91cdff9bbde20e465f4c869df197afd807e977e6))
* **build:** shared/ values via auto-imports, not relative runtime imports ([d7393cf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d7393cfae9f23e78a6dd31e4f96d44cbe22f9318))
* **cart:** X-Cart-Id header is now the cart UUID, not the integer PK ([61f08ac](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/61f08ac57f06cfa62b97a9f02455d65dd12c4513))
* **checkout:** take the currency from the cart or tenant, never a literal ([de5ff39](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/de5ff3953a1dcf116f39ccf0f489a3b3c7b8bdd3))
* **image:** media-stream provider passes Django path through unchanged ([94d9397](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/94d9397fd6dfce773fac9302ea8c0ec0d55480b8))
* multi-tenant fixes — cache port stripping, tenant utils, page config ([78c07d1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/78c07d19cb70471b360c6b13772c68b4bc792015))
* **seo:** canonicalise id/slug routes on the entity, not the request URL ([7b2f890](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7b2f890672c6d2aa4957f8459ee0880a0d892565))
* **seo:** rebase localeHead canonical/hreflang/og:url onto the tenant origin ([bda8a3d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bda8a3db5397a03d8cc828657b2244afc7c77812)), closes [#2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/2)
* **server:** rebase DRF next links onto the internal origin; tenant site-config priority ([cc4a24a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cc4a24a77e5d5893f6ec62ca2bd2e746a21d5edb))
* **tenant:** add tenantCacheKey to all shipping cache routes (P0 cache leak) ([107292b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/107292b7efd4c8916bcb7ef73bd2fd7499959cb9))
* **tenant:** brand assets are data, not defaults — banner, logo, parity texts ([f93e4c0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f93e4c0a728b749412feccc056d855c61ba87690)), closes [#2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/2)
* **tenant:** bypass tenant resolution for sitemap + AI-ready endpoints ([9de39dd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9de39dd2037f51ba05c517f64cf343935d06ca7b))
* **tenant:** cleanup hygiene — health route, LRU tenant cache, brand polish ([21c5e57](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/21c5e57800eb34eb0c891d7db2d75f82012a1242))
* **tenant:** close cross-tenant gaps found by the multi-tenant audit ([5c7cbb1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5c7cbb1a2875daa4ee104c55e32a23ca5c4d26b8))
* **tenant:** CSP connect-src WebSocket host uses request host, not build-time constant ([be5882e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/be5882eaf85cb013d848989106f570b3c9cc2570))
* **tenant:** drop plan field from useTenantStore — TenantConfig no longer exposes it ([b8c8081](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b8c8081e9f80d01a95ad66f36a61069c7cbd2128))
* **tenant:** expand bypass list — favicon, robots, manifest, openapi, _health ([2b5b2bd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2b5b2bdf6ec5b9bf5eeef83c0431f66c9be8fec3))
* **tenant:** favicon family, manifest icons, and notification icon are tenant-scoped ([4af8294](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4af8294a169c1cc4da5837f290b898436468e48b))
* **tenant:** forward the host on SSR fetches, stop trusting the prerender header, restore the og card ([0b104ff](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0b104ff3223c3150958a0bc49697fac81907f15c)), closes [#3364FF](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/3364FF) [#FF00BD](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/FF00BD)
* **tenant:** health probe bypass, tenant-path image detection, hoisted cached fetchers ([ea6c1d4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ea6c1d4535d67587b694f49fdbed6c1a2b2569a9))
* **tenant:** move platform brand statics to /platform-favicon; legacy paths are middleware-owned ([83ad305](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/83ad305eb73c847329f66f189fa99f07aabc07a2)), closes [#2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/2)
* **tenant:** optimise tenant CMS images, and keep the platform's square auth mark ([59e0c83](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/59e0c8389208384b7b027a4cbfc96cb63cac9e8a))
* **tenant:** post-merge audit — close Nuxt multi-tenant gaps ([b61aba1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b61aba1fcfc23a237d141a92e48e163085fd96e0))
* **tenant:** pre-cutover multi-tenant correctness sweep ([06d3931](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/06d393100bdb34d2c797a4f1f345b85afc50bd3f))
* **tenant:** product canonical + category OG image read tenant primary domain ([a40fc8b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a40fc8b701bdc264190dfbff0aac78163c777476))
* **tenant:** replace hardcoded Webside branding with tenant values ([e39e4f2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e39e4f2af1a41ea8e0285ae41c6f849fec1421c5))
* **tenant:** replace module canonical redirect with tenant-aware middleware ([76f6ce3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/76f6ce31ec545d47558f28bef4dfa347a547e574))
* **tenant:** robots plugin consumed the wrong TenantResult shape ([391da44](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/391da441bfdef7bfafb82e30c67db13a894ba7fb))
* **tenant:** site-config write, probe bypass, manifest/sitemap tenant context, md mirrors ([e54f671](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e54f6717793856119a1b8bdadd2928f41e1f01e3))
* **tenant:** stop shipping the platform store's pages and footer to every tenant ([e98649e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e98649e20c9edb8df6cab9fe23055fb4e2de6ad5))
* **tenant:** tenant-key new cached routes + feeds ([a5fc7f2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a5fc7f2183a6af7584d50823ff62f3e8207eaa05))
* **tenant:** theme-color + Navbar logo from tenantStore ([b947767](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b947767350885e23430cb95b84799478a84eae7a))
* **tenant:** validate resolve response with Zod, distinguish 5xx from 404 ([aa5bc0d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/aa5bc0d5227f56fe581a5a8e11e552f07a145b49))


### Features

* **analytics:** use per-tenant GA tracking id with platform fallback ([ace03c2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ace03c2f472c236b559c118bdd66254ce5d67a2d))
* **builder:** exact-parity brand pages as tenant variants + custom-page catch-all ([02e14f0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/02e14f05a324e9c7aa7d1b16466e1b8d05684293))
* **checkout:** per-tenant BoxNow partner id ([6b7b3d1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6b7b3d1e1587fafedaa8ff6ecec8d0b1a24b6b99))
* **footer:** per-tenant social links ([43171bf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/43171bf00d01460639bf72494573d3e372bf6fe2))
* Init ([2a2760c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2a2760cbd28c2e5ff76e186e1a603ebf173bad30))
* **loyalty:** gate on tenant.loyaltyEnabled in addition to extra_settings ([a63af9c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a63af9c6f6e0c2996fefc67060ac68d60b8b0187))
* **meta-pixel:** use per-tenant pixel id with platform fallback ([df0f922](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/df0f9223e876b2d7a1253dbe23479f6049150315))
* **seo:** exclude blog from sitemap+RSS when tenant.blogEnabled=false ([ee8df24](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ee8df241dd8fb3498b99adcdc8fa88f987596863))
* **seo:** inject store description from tenant config ([5df5290](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5df52906dd27dc691b4d15ebb876bb06231a93ee))
* sitemap test ([9821823](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9821823463cd9b7a6e4e2f9f8b80d5503dff78b5))
* **tenant:** chain tenant.loyaltyEnabled into loyalty nav + widgets ([26d219a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/26d219a5483786432407cfe3695e4cb9296b582c))
* **tenant:** consume apiDomain browser-side; branding batch ([7138b88](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7138b8838a645f44553e87dde140693ae2200713))
* **tenant:** consume stripePublishableKey + allowedCspSources from TenantConfig ([39395c2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/39395c2df017eacb9fd7536b2287d9e0db7db5e3))
* **tenant:** expose new fields on useTenantStore (analytics, socials, MFA, Turnstile, BoxNow) ([86abb4d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/86abb4dee7622e846f4bfe5c5a1a1c43739edae8))
* **tenant:** gate blog feature via tenant.blogEnabled plan flag ([74abc91](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/74abc913b57252fb54473932fad4bfb5b54d5699))
* **tenant:** homepage runs on the page builder; branded bands on marketing pages ([3fd8477](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3fd8477a2e37186c052b61e57efcc8dcb11199eb))
* **tenant:** locale + currency from tenant config ([4e67b20](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4e67b208d1f20903488e97d80d656eaa410e2fe0))
* **tenant:** operator-configurable chrome navigation + page-config tenant-fetch fix ([f65f550](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f65f550c9ea0dc1564a3bdb435b2ba930e95ce8d))
* **tenant:** per-tenant robots.txt ([f3140fc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f3140fc484ac27d0e541fcee8693f161bb2518c9))
* **tenant:** per-tenant TikTok Pixel, mirroring the Meta Pixel pattern ([6e173d0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6e173d06a431e59bb44ee8cd2c8c474eece8b790))
* **tenant:** scope cached routes + forwarded host per request ([d4660cd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d4660cdc257bba43642a3b5e169b580d6baf4372))
* **tenant:** tenant-aware media-stream image URLs via schemaName ([fa8aed8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fa8aed88fb91b78c58c58fb07fa57579165ad081))
* **tenant:** tenant-aware PWA manifest (storeName, accentHex, faviconUrl, locale) ([b4e0d73](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b4e0d73d913ea5eddef36f54bb0a625ad8f0ca52))
* **tenant:** tenant-aware SEO, favicon, footer, content pages and contact routing ([cdf30f3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cdf30f32fc66853a7c2740a87a7f3702c2a04b04))
* **tenant:** unified design-token layer — full-palette SSR theming, fonts, dark logo ([c774304](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c7743042e235c7de6d004dbd389a1f82f0e4e9dd))
* **turnstile:** per-tenant site key with platform fallback ([1895963](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/18959632f230da17d66d688dd2ec385cbfa98455))

## [3.151.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.151.0...v3.151.1) (2026-08-17)


### Bug Fixes

* **search:** audit round - federated All tab, click positions, dead code ([#20](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/20)) ([d483963](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d4839632ffae96426a41794ed4078db05fb45af0))

# [3.151.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.150.0...v3.151.0) (2026-08-17)


### Features

* **search:** click attribution and relaxed-query disclosure ([#19](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/19)) ([7181cab](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7181cabc5bf92114305034de1ebbf5af374d11ba)), closes [#16](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/16)

# [3.150.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.149.0...v3.150.0) (2026-08-16)


### Features

* **chat:** gate the widget behind the CHAT_WIDGET_ENABLED setting ([75c8e7c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/75c8e7c232f17087cf69a8b0ca4ead5f838aad9d))

# [3.149.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.148.1...v3.149.0) (2026-08-16)


### Features

* **chat:** markdown rendering, tool activity chips, shimmer indicator ([5ca7fc0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5ca7fc0e0017e67696314a490592cf278de17139))

## [3.148.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.148.0...v3.148.1) (2026-08-16)


### Bug Fixes

* **chat:** inset the prompt bar from the panel edges ([96e66e2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/96e66e2e931f552d8b49fe7f01bced8e01bbafe1))

# [3.148.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.147.1...v3.148.0) (2026-08-16)


### Features

* **chat:** floating assistant panel with branded look ([699e13b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/699e13ba36eee68012f2fb2cd18abb420cf56c81))

## [3.147.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.147.0...v3.147.1) (2026-08-16)


### Bug Fixes

* **agent:** actually list my_favourites on the MCP server card ([d27fc23](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d27fc23db92628459dbd07d0c9f648c5aa6ec83a))

# [3.147.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.146.1...v3.147.0) (2026-08-16)


### Features

* **agent:** my_favourites on the server card + favourites:read scope ([227515f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/227515f3abd9898f80b237e1606b6b6ecf9423a6))

## [3.146.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.146.0...v3.146.1) (2026-08-16)


### Bug Fixes

* **openapi:** sync schema YAML files from schema.json ([1050001](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/10500015264a8f603d9799ef4e59764fb46f5f9b))

# [3.146.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.145.0...v3.146.0) (2026-08-16)


### Features

* **agent:** real OAuth discovery metadata + account tools on the server card ([1af5b08](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1af5b08a4ad84ed0bfac8bd8c459cdf7dad43658))
* cart claim handoff route + real MCP server card ([ee7eb7d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ee7eb7d966a09a8d4066c514e15223a7ed71b24c))
* **chat:** first-party shopping assistant widget ([235752d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/235752dedc8ad8854ce1382ac41a2f9e2189d17d))

# [3.145.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.144.0...v3.145.0) (2026-08-14)


### Features

* **security:** nonce-based strict CSP for SSR + baked CSP for prerendered pages ([4bb40bd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4bb40bdcd04ada7c6d6e7d7bf3ffd561a0918cbf))

# [3.144.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.143.7...v3.144.0) (2026-08-13)


### Features

* Bump Versions ([b844d6c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b844d6c4c749fb5511080c99db537b1b63bf482e))

## [3.143.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.143.6...v3.143.7) (2026-08-13)


### Bug Fixes

* **openapi:** regen client — ACS address-validation response fields now optional ([b95b623](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b95b623c32cead7505a770e53198b71107723629))

## [3.143.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.143.5...v3.143.6) (2026-08-13)


### Bug Fixes

* **api:** close response-validation gaps and regen OpenAPI client ([01eb991](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/01eb9918d0d16248a0b0085c62c03a4fdcdcb765))

## [3.143.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.143.4...v3.143.5) (2026-08-13)


### Bug Fixes

* **api:** surface upstream 4xx bodies on webauthn and address/account routes ([0c79de3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0c79de321307326df3913b2d8f94121414039c6e))

## [3.143.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.143.3...v3.143.4) (2026-08-12)


### Bug Fixes

* **security:** stop baking real secrets into the build output ([71981ba](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/71981bab2b6a3d9c136f83fb5c7155f8b5697ea6))

## [3.143.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.143.2...v3.143.3) (2026-08-12)


### Bug Fixes

* surface backend errors, align form validation ([baa9ff9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/baa9ff93776d36196d5b94281b9cd7415cde2027))

## [3.143.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.143.1...v3.143.2) (2026-08-11)


### Bug Fixes

* **deps:** bump nuxt stack; fix i18n + seo fallout ([c29bb3c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c29bb3c64d8ea758b09fe0cef6ad93f9fb52a7e6)), closes [#868](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/868)
* **deps:** resolve Trivy HIGH findings blocking CI ([6df35c9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6df35c9e866692a0829f9d8589a9f740ee278564))

## [3.143.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.143.0...v3.143.1) (2026-07-25)


### Bug Fixes

* **deps:** force brace-expansion >=5.0.8 (CVE-2026-14257) ([5cda8e8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5cda8e8b32f9ac78c44a02d55dbffb3fdd6646d2))

# [3.143.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.142.19...v3.143.0) (2026-07-24)


### Bug Fixes

* **deps:** patch HIGH/CRITICAL CVEs blocking the Trivy gate ([7219625](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7219625d08921253b01e14c7a685bbfed4a9e702))


### Features

* bump nuxt 4.5 stack + fix upgrade breakages ([bac0a1a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bac0a1accee6c6a39505a936074f6d234253c4c0)), closes [typescript-eslint#12518](https://github.com/typescript-eslint/issues/12518)

## [3.142.19](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.142.18...v3.142.19) (2026-07-18)


### Bug Fixes

* **auth:** keep the stored session token when allauth omits it from an error response ([#18](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/18)) ([d867800](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d86780000144fb92b78dc57d10290340769a3d46))

## [3.142.18](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.142.17...v3.142.18) (2026-07-18)


### Bug Fixes

* **auth:** resolve interceptor/form navigation race + forward all allauth 4xx bodies ([#17](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/17)) ([438e087](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/438e087567fb1742eeff82e801af989960a598e3))

## [3.142.17](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.142.16...v3.142.17) (2026-07-18)


### Bug Fixes

* **auth:** advance every allauth flow on a pending-flow 401 (login-by-code → 2FA, etc.) ([#16](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/16)) ([610c7e7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/610c7e721f9de92ca14eb8890e80220be2d9272a))

## [3.142.16](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.142.15...v3.142.16) (2026-07-18)


### Bug Fixes

* **auth:** forward allauth pending-flow payload to the client (Nitro strips createError data) ([#15](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/15)) ([06b9df2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/06b9df24386be1b3ee6eafebc39b0e264ff0f2a8))

## [3.142.15](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.142.14...v3.142.15) (2026-07-18)


### Bug Fixes

* **auth:** unwrap the allauth payload from the Nitro error wrapper ([#14](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/14)) ([940b8ad](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/940b8ada96b6c587145caf636d7b185e6cf7a115))

## [3.142.14](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.142.13...v3.142.14) (2026-07-18)


### Bug Fixes

* **auth:** advance to the pending flow on allauth 401 (login MFA + login-by-code) ([#13](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/13)) ([abbc8da](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/abbc8daa2afbdc51eb42270ca39d684ee3ef019c))

## [3.142.13](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.142.12...v3.142.13) (2026-07-18)


### Bug Fixes

* **openapi:** realign full schema with Django to eliminate contract drift ([#12](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/12)) ([776735f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/776735f8d0e8f4e15dcf2c25d1c1fef85f658941))

## [3.142.12](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.142.11...v3.142.12) (2026-07-18)


### Bug Fixes

* **openapi:** drop internal-only fields from Acs/BoxNow shipment detail schema ([#11](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/11)) ([edac951](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/edac9517d4f03fd42de4168d7aceccc4e3934734))

## [3.142.11](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.142.10...v3.142.11) (2026-07-18)


### Bug Fixes

* **checkout,cart:** resolve 2026-07 cart & order flow audit findings ([5cd11ee](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5cd11eefc9353ac0efce6c146e47f21cc98e1c85))

## [3.142.10](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.142.9...v3.142.10) (2026-07-17)


### Bug Fixes

* **cache:** don't serve stale results for sort/filter product listings ([b2b215d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b2b215dce13ca5559a8a829636764392633e01ae))

## [3.142.9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.142.8...v3.142.9) (2026-07-17)


### Bug Fixes

* **analytics:** gate GA4 behind denied consent defaults before the cookie banner ([f15e0cb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f15e0cb79fb740f9c82ee5cdd141385f1fb46a30))
* **cart:** send guest cart UUID in X-Cart-Id (backend IDOR fix) ([e156dc2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e156dc29060cf0f2d991d79787a7df79c1836a6e))

## [3.142.8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.142.7...v3.142.8) (2026-07-13)


### Bug Fixes

* **cart:** anchor mobile remove button inside its item card ([9c11c5b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9c11c5b1e18b9408fd25b032d08556ad983b3891))

## [3.142.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.142.6...v3.142.7) (2026-07-12)


### Bug Fixes

* **cart:** track add_to_cart for reordered items ([27ed06e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/27ed06e1a7c9373ee6bffbae97c3b80a3f8f85da))

## [3.142.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.142.5...v3.142.6) (2026-07-12)


### Bug Fixes

* **cart:** track add_to_cart on quantity increases ([3c5f442](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3c5f442c0de0ffcac58b698f1189cd612e6e4653))

## [3.142.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.142.4...v3.142.5) (2026-07-12)


### Bug Fixes

* **scripts:** disable first-party proxy via registry entries ([e6aba14](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e6aba1499726b1cef79bf5dd3c7e914988a3dee4))

## [3.142.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.142.3...v3.142.4) (2026-07-12)


### Bug Fixes

* **scripts:** disable bundling for Meta and TikTok pixels ([db00933](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/db0093385e57b1268f33b5b80c51d020285aad6f))

## [3.142.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.142.2...v3.142.3) (2026-07-12)


### Bug Fixes

* **2fa:** allow recovery-code login and fix WebAuthn page redirect ([00a676a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/00a676ada10862db7d600da99fdafad7ab8758d5))
* **account:** handle cross-device email verification and unblock code entry ([f3aab78](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f3aab78e31cc3ca805f463ab6d7db4c6a5925700))
* **account:** stop birth-date day-shift and show real order total ([d3685c5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d3685c5ed7274ef5089c68e049cd6f8e153bb28e))
* **blog:** apply liked state on initial load for posts and comments ([7c436f2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7c436f2f59f830df2915e79e989ada93fbc48ae3))
* **cart:** keep list mounted during mutations instead of flashing skeletons ([ede3513](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ede351363c4433b64974d65b271de238bb139aa4))
* **checkout:** stop retry deadlock that permanently bricks submit ([5935519](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/593551972c1f0d1dd5b08fe8934dbbe2dc3b2985))
* **loyalty:** use configured redemption ratio instead of hardcoded 100 ([868d0a9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/868d0a9b4b6f7c7ad20db32fe35b5570345311e1))
* **products:** correct star rating scale and sort field values ([b40c2e1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b40c2e19eb042c4ecd2ff5bcf981f5eea40521b3))
* **scripts:** load Meta and TikTok pixels without the proxy ([9844581](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9844581ac1c62c757c2f72d116c3b1ff4143dde6))
* **search:** migrate pagination and per-page controls to Nuxt UI v4 API ([f09749c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f09749c6a929496a6c7d9aa6104c5b82b0ad1e3d))

## [3.142.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.142.1...v3.142.2) (2026-07-12)


### Bug Fixes

* **scripts:** trigger false for composable-driven registry entries ([1cc7b43](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1cc7b43e32986f485f49310d3e6ffcc171b1b639))

## [3.142.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.142.0...v3.142.1) (2026-07-11)


### Bug Fixes

* **scripts:** register googleAnalytics and stripe ([b1be4fe](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b1be4fe95c74d33dac02da1efe6064cc663e92cc))

# [3.142.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.141.2...v3.142.0) (2026-07-11)


### Features

* Bump Versions ([57d238a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/57d238a0a62b07288e5a521aec3acc493969a7cf))

## [3.141.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.141.1...v3.141.2) (2026-07-05)


### Bug Fixes

* **server:** log upstream 4xx at warn instead of error ([55214a9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/55214a9838da8a731a3ca9afa7e86e0e89d83a36))

## [3.141.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.141.0...v3.141.1) (2026-07-04)


### Bug Fixes

* **blog:** skip liked-posts fetch when logged out ([d066999](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d066999b0904fbdcfe37ba246bee9cc1e77d76d1))
* **sitemap:** use single mode for llms.txt pages ([9c77e81](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9c77e81e75d55a2895494f86b160f0c10a762c68))

# [3.141.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.140.1...v3.141.0) (2026-07-04)


### Features

* **feeds:** add Meta and TikTok XML product catalog feeds ([0014ffc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0014ffcea4e7cc41d5c48893f4a51c1eb1e9c1ba))

## [3.140.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.140.0...v3.140.1) (2026-07-03)


### Bug Fixes

* **product:** stop variant strip stretching page sideways ([a78c4b1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a78c4b1dbe6e45e85d629142d317075513c2255d))

# [3.140.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.139.3...v3.140.0) (2026-07-02)


### Features

* **analytics:** add consent-gated TikTok Pixel ([0ae54d2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0ae54d26049465a4b09c24581e863239217c5feb))

## [3.139.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.139.2...v3.139.3) (2026-07-02)


### Bug Fixes

* **checkout:** fire purchase pixels for COD orders ([fe48711](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fe48711e7a285053fe4c0e9ac85d36b3475d5e7f))

## [3.139.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.139.1...v3.139.2) (2026-07-02)


### Performance Improvements

* **pdp:** fetchpriority LCP image, cache scripts ([9f94a20](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9f94a206a4b20449753161a6c703fbcb1f9cc501))

## [3.139.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.139.0...v3.139.1) (2026-07-02)


### Bug Fixes

* **checkout:** route Viva card payments to the order success page ([33982a7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/33982a722480ba0a8c75de214b461b0282c62a87))

# [3.139.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.138.1...v3.139.0) (2026-07-02)


### Bug Fixes

* **product:** stop variant carousel blowing out mobile layout ([31b8ea6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/31b8ea691d0b02ecf49a8c4a5f7c3f779b1b50a6))


### Features

* **blog:** display author byline on article page ([cf847dd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cf847dd4b5d381695a718021bef6f876fe67a19f))

## [3.138.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.138.0...v3.138.1) (2026-07-02)


### Bug Fixes

* **ssr:** degrade gracefully when backend blips ([838ecd8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/838ecd888c68c6096395c2b0dfb2774889e6bdf9))

# [3.138.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.137.1...v3.138.0) (2026-07-02)


### Features

* **product:** mobile carousel for variant cards ([78f7aa7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/78f7aa779b12c1fd887bde345835dee20796b5c4))

## [3.137.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.137.0...v3.137.1) (2026-07-02)


### Bug Fixes

* **csp:** unblock Meta Pixel iframe and form POST ([abab994](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/abab994a4d488178303b52acd8fc4456c72eabc1))

# [3.137.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.136.0...v3.137.0) (2026-07-02)


### Bug Fixes

* **build:** drop class-shaped token from comment ([52aac1b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/52aac1bc6dca0c920be939a4379cd81004eee99f))
* **checkout:** allow BoxNow v4 widget origin in CSP ([d99a566](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d99a56625d76ee6f8cbf57025a4db4e346879dae))
* **ui:** return void from UButton click handlers ([94538da](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/94538dac3c9e16916e76f7b8fe420b3099c6fbc5))


### Features

* **product:** add variant selector on PDP ([7deef6a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7deef6a3e3d209ab12c31ec81ce361abd23d5e52))

# [3.136.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.135.2...v3.136.0) (2026-07-02)


### Features

* Bump Versions ([6f29acb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6f29acb6f55d3a2dca99fb59c6f9d8370ca1afa0))

## [3.135.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.135.1...v3.135.2) (2026-06-29)


### Bug Fixes

* **csp:** use public API origin instead of internal SSR upstream ([c8685fd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c8685fd3938452085fd83f0045f60f889e9587e2))

## [3.135.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.135.0...v3.135.1) (2026-06-28)


### Bug Fixes

* **deps:** cap undici override at <8 to keep jsdom working ([42848bd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/42848bd0864675ae640429e776d3f396212aaba0))

# [3.135.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.134.8...v3.135.0) (2026-06-28)


### Bug Fixes

* **deps:** patch HIGH-severity CVEs flagged by Trivy ([aa7065e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/aa7065ead0cb3750ca6f9edc57e2858151b43655)), closes [HI#severity](https://github.com/HI/issues/severity)


### Features

* Bump Versions ([4792b1a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4792b1a395673aa34b74a26cd6c4a4973ac599d9))

## [3.134.8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.134.7...v3.134.8) (2026-05-27)


### Bug Fixes

* RECENTLY_VIEWED_ENABLED false by default ([cda8bd5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cda8bd54377c3b6a631de51a80d46542f9a44cba))

## [3.134.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.134.6...v3.134.7) (2026-05-27)


### Bug Fixes

* **csp:** allow GA4 analytics + remarketing origins ([200a4c1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/200a4c1b0b86769c24151d7a755afa5784e5f4f9))


### Performance Improvements

* **home:** speed up mobile LCP/FCP for PageSpeed ([07aced8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/07aced8c673ad20b94f6b9da6fb5fe8bcbd3464c))

## [3.134.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.134.5...v3.134.6) (2026-05-26)


### Bug Fixes

* **image:** route media-origin SVGs through mediaStream, not none ([defbc11](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/defbc11992be84340cae8034314de5a9983755ec))

## [3.134.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.134.4...v3.134.5) (2026-05-26)


### Bug Fixes

* **image:** never rasterize SVGs in ImgWithFallback ([0b36328](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0b36328dd5719e8241df18defc7c9e007dd83fde))


### Performance Improvements

* **image:** replace navbar logo with optimized raster master ([9d4089a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9d4089a6aacb189e0afbeb5019fc0294df8406f9))

## [3.134.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.134.3...v3.134.4) (2026-05-26)


### Bug Fixes

* **image:** serve navbar logo SVG raw to avoid IPX rasterization ([7e04e9c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7e04e9c44ffa9808e82611e171f74efbce8b4525))

## [3.134.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.134.2...v3.134.3) (2026-05-26)


### Bug Fixes

* **server:** shorten regions/countries proxy cache TTL so admin reorders surface ([8d1a932](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8d1a932568bc14384afea68f22f327f0ee070abd))

## [3.134.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.134.1...v3.134.2) (2026-05-26)


### Bug Fixes

* **logging:** log client (4xx) errors as warn, not error ([0bef179](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0bef1798a0f30cc541dce8384902a118e6f01b7a))

## [3.134.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.134.0...v3.134.1) (2026-05-26)


### Bug Fixes

* **checkout:** handle payment_verification order error type ([f8e8ce7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f8e8ce7a9f4b13b44f2e26b822b1a6aa9f30b4e4))

# [3.134.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.133.0...v3.134.0) (2026-05-26)


### Bug Fixes

* **i18n:** resolve route type errors in v10.4.0 ([d8ce066](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d8ce066c5e1f0bca5a120cdcd84cdcb58e70c027))
* pnpm workspace ([035e266](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/035e2662266844ba2521d78012b1062ad22f30a7))
* pnpm workspace ([f5d757f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f5d757f7da8e80df8bb9343f787ffc585e5b3b7f))


### Features

* Bump Versions ([a0c9517](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a0c9517ef48d82d751bbeecb924f7a8dd8210de8))

# [3.133.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.132.0...v3.133.0) (2026-05-25)


### Features

* **checkout:** remove place (Περιοχή) field, keep region ([f927360](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f92736008b280048a9e4ddad06d115515908a31a))

# [3.132.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.131.0...v3.132.0) (2026-05-22)


### Features

* Bump Versions ([d05422c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d05422c8d688a095ea6aee1af30f93ab8ca9c94c))

# [3.131.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.130.1...v3.131.0) (2026-05-22)


### Features

* **checkout:** source shipping carrier logos from the API ([eeff8ea](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/eeff8ea7ee06d5a91754438af9d80e6951f6dedf))

## [3.130.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.130.0...v3.130.1) (2026-05-21)


### Bug Fixes

* checkout success carousel UI ([c018c57](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c018c57f3b897e785c132889957079997af005af))

# [3.130.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.129.0...v3.130.0) (2026-05-21)


### Features

* **checkout:** recommend featured blog posts on success page ([aa5d899](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/aa5d899ef7ac1f342654ed4b239891a00a0d781c))

# [3.129.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.128.0...v3.129.0) (2026-05-21)


### Features

* **pages:** UI/UX refresh for about, vision, microlearning and legal pages ([07ef1eb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/07ef1ebeed21d2b9c5231e6f0d1fa6df5cda4bb7))

# [3.128.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.127.0...v3.128.0) (2026-05-21)


### Features

* **checkout:** make stepper headers click-navigable and scroll to top on step change ([0b7ad57](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0b7ad57e705e16f5bc9d89f727b419f454323bd1))

# [3.127.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.126.0...v3.127.0) (2026-05-21)


### Features

* **checkout:** move primary CTA into sidebar next to order total ([2672f50](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2672f500e71e7c2b4807ad281394516d808b87ba)), closes [#button](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/button)

# [3.126.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.125.0...v3.126.0) (2026-05-21)


### Features

* **checkout:** dedicated layout with minimal header, no footer ([87af2b0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/87af2b085ef2a039c4102c0fefb619d3be2a6c6a))

# [3.125.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.124.2...v3.125.0) (2026-05-21)


### Features

* **blog:** show homepage banner under related sections on post page ([279cb14](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/279cb14c03d81bd3de4628dc50d5f9e0eedd015f))

## [3.124.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.124.1...v3.124.2) (2026-05-20)


### Bug Fixes

* **checkout:** allow home_delivery PI without provider code ([ebf7773](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ebf7773a97b6c18b93121ccafcb04849adfa916b))
* **checkout:** forward shipping carrier to create-payment-intent ([b67cd1b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b67cd1b946383f9cba1a6052d1bb62074293523c))
* locales ([300355c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/300355c5a6700ac76e9cf2789c7469b72329ee70))

## [3.124.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.124.0...v3.124.1) (2026-05-20)


### Bug Fixes

* **openapi:** re-sync schema.yml files from schema.json ([2bee055](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2bee055238903dc63155e592b2363989fd6f0ff8))

# [3.124.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.123.3...v3.124.0) (2026-05-20)


### Features

* **shipping:** show "Δωρεάν μεταφορικά άνω των X €" on PDP + cart ([e0eec69](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e0eec69b23fc70456bced635ad20db9606436729))

## [3.123.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.123.2...v3.123.3) (2026-05-20)


### Bug Fixes

* **toaster:** override compoundVariant instead of slot to actually push viewport down ([23bae04](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/23bae0464e0af5ffcdb668bb12f0fdc21ae49ec2))

## [3.123.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.123.1...v3.123.2) (2026-05-20)


### Bug Fixes

* **map:** revert force-leaflet-esm + leaflet refactor — restore working leaflet/markercluster bundling ([eb6331d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/eb6331dfbc74da590d3ce4072bd601723cd8feb6))

## [3.123.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.123.0...v3.123.1) (2026-05-20)


### Bug Fixes

* **map:** defer leaflet load + split markercluster chunk to stop prod outage ([89d4f93](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/89d4f93f871a33bff07581059120ce923edbd652))

# [3.123.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.122.0...v3.123.0) (2026-05-20)


### Features

* Bump Versions ([08b7440](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/08b74401c4cf7469fd351492a82fbce1944d3cd3))

# [3.122.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.121.7...v3.122.0) (2026-05-19)


### Bug Fixes

* **toaster:** push toast viewport below the sticky header ([a2f251e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a2f251e281435e0382971de2471be124caddeddb))


### Features

* Bump Version ([cd249e5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cd249e5f6ac886a78b51ebaeef5dc7b3d6e142e3))

## [3.121.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.121.6...v3.121.7) (2026-05-19)


### Bug Fixes

* **checkout:** render shipping methods in backend priority order ([064d1c2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/064d1c2fc31406f079602ee05d7defeaff46df9a))

## [3.121.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.121.5...v3.121.6) (2026-05-19)


### Bug Fixes

* **cart:** stop auto-navigating to checkout when first item is added ([9e7c1c2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9e7c1c25d8f6a878618aadc7676a2fdd019461a7))
* checkout navigation ([eb56fa5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/eb56fa5d3e38fef844f273b803e522ee7e975abe))

## [3.121.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.121.4...v3.121.5) (2026-05-19)


### Bug Fixes

* **checkout:** forward Viva eventId so success-page redirect survives webhook race ([0cc7ffc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0cc7ffc223c57212c5eb77ba573b3df6e2ed44a3)), closes [#71](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/71)

## [3.121.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.121.3...v3.121.4) (2026-05-19)


### Bug Fixes

* **cart:** show product name in add-to-cart toast for search results ([d139dbd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d139dbdd1094d32b5a9a063caaa91b4d077c1781))

## [3.121.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.121.2...v3.121.3) (2026-05-19)


### Bug Fixes

* **release:** cut patch release after legacy-checkout-comment + DynamicForm refactor ([54b49f3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/54b49f37151cc888bb00e6e8ed88c809d52ed65d))

## [3.121.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.121.1...v3.121.2) (2026-05-18)


### Bug Fixes

* **rss:** correct media-stream URL shape (quality.format, not format/quality) ([06985c3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/06985c357e569c4049d0cee21646bd0ecc1cc244))

## [3.121.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.121.0...v3.121.1) (2026-05-18)


### Bug Fixes

* **ai-ready:** disable autoI18n and contentSignal ([447c647](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/447c64708d523b43f52d8ddf89fc986a6d3359e5))

# [3.121.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.120.0...v3.121.0) (2026-05-18)


### Bug Fixes

* **checkout:** hide shipping cost until method is selected ([945d9bf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/945d9bf66b57ffc6627ae462a2c089b5a5df0216))
* **products:** restore desktop-only guard on filter sidebar after mobile removal ([77ac1d1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/77ac1d1876fb992949739cb5b107ae7e97f04b5c))
* remove product category mobile filters ([1033618](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/10336186fade1b55b73e03bb1e161558cb27ab58))


### Features

* **checkout:** clarify that customer notes go on the courier voucher ([5e80532](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5e805329fe2ce6ed4e36c7e446a9414ebf4f7348))

# [3.120.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.119.0...v3.120.0) (2026-05-18)


### Features

* Bump Versions ([92c6de3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/92c6de3b1006b0b4ec1284a4dad3420d3ee834ba))

# [3.119.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.118.2...v3.119.0) (2026-05-16)


### Bug Fixes

* **analytics:** always pass explicit TTL on rate-limit setItem ([301cff3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/301cff3d7e2a39024c2758790bfb8fe873b56265))
* **blog:** always pass explicit TTL on view-count rate-limit setItem ([2043975](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/20439756fb4518e0109d4017a482b7c783422104))


### Features

* **analytics:** track cookie banner accept rate via evlog wide events ([b81e10d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b81e10d683f93697502447344ecdea1fd48f4312))

## [3.118.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.118.1...v3.118.2) (2026-05-15)


### Bug Fixes

* **deps:** pin devalue >=5.8.1 to mitigate CVE-2026-42570 ([15fc37c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/15fc37c6ee71fac4d43e8ec2115fd1214ff977ab)), closes [HI#severity](https://github.com/HI/issues/severity)
* **time:** render all datetimes via <NuxtTime> ([53157a2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/53157a24fb30dc5513ce60013ef93242e78eb6b3))

## [3.118.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.118.0...v3.118.1) (2026-05-14)


### Bug Fixes

* **navbar:** size mobile cart icon to match sibling icons ([813d489](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/813d489f6e5ab7d9cb4c86c93452c6b87a51f65b))

# [3.118.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.117.4...v3.118.0) (2026-05-14)


### Features

* **storefront:** mobile cart placement, add-to-cart toast, hide VAT in checkout ([a808c77](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a808c779f34b5a3c725da07b20dfcc05660a9182))

## [3.117.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.117.3...v3.117.4) (2026-05-13)


### Bug Fixes

* **account/orders:** trim title-keys to curated timeline types ([7f38744](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7f38744dd7b37089e0bc7572163c2caa72602c06))

## [3.117.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.117.2...v3.117.3) (2026-05-13)


### Bug Fixes

* **order:** restore ACS Open Tracking button with correct deep-link URL ([4a2d271](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4a2d271c8ae4079056ef869f2549c231311d3208))

## [3.117.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.117.1...v3.117.2) (2026-05-13)


### Bug Fixes

* **order:** correct tracking URLs + readable history timeline ([0613624](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0613624a28076166992beb0c4b42cbaad8b255e8))

## [3.117.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.117.0...v3.117.1) (2026-05-13)


### Bug Fixes

* **auth:** await fetch() before firing the navigation watcher ([8d86635](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8d86635b40c2f4ff1010db004cd0093d698873ff))
* **auth:** close race + interaction bugs surfaced by post-OAuth deep audit ([3b50cce](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3b50cce93a5887b87a092f552709822be5983b3e))

# [3.117.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.116.2...v3.117.0) (2026-05-12)


### Bug Fixes

* **auth:** assert non-null pathForFlow result in MFA flow callers ([eb08713](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/eb0871305bc42b21fc90badd0dd27f75deef2b6e))


### Features

* **checkout:** add Viva Wallet return-URL callback page ([8d1d09b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8d1d09b14d5fd7df713025214badeb78889f37a5)), closes [#55](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/55)
* **home:** link main banner to mini powerbank product ([396c099](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/396c099d1a81181a91c9b13f383f5e137f961365))

## [3.116.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.116.1...v3.116.2) (2026-05-12)


### Bug Fixes

* **auth:** close audit gaps across error handling, session, MFA, OAuth ([36601e2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/36601e21ff6fe57bc99f1f0f13aa1849895aab56))
* **checkout:** hide zero-cost suffix on pay-way radio labels ([6d5b1cc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6d5b1cc66305cc302583c6a8451160cfbad10898))

## [3.116.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.116.0...v3.116.1) (2026-05-12)


### Bug Fixes

* **auth:** prefer WebAuthn over recovery codes as default 2FA method ([7d298f8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7d298f88e7a83880c79c63eeef619311c899ca41))

# [3.116.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.115.0...v3.116.0) (2026-05-12)


### Bug Fixes

* **checkout:** close guest cart-clear 401, release reservations on fail, polish order tracking UX ([2ac869e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2ac869ed9c7d95bb7f285716bdde1e47985d598a))
* **checkout:** open locker picker when Continue clicked without one selected ([43f25bf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/43f25bfb01e6a96e3e769570daf26742bfc5abae))


### Features

* new banners ([fa5d7b8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fa5d7b82d4440e62e50958f22132a8d28596d04a))

# [3.115.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.114.6...v3.115.0) (2026-05-12)


### Bug Fixes

* **security:** override fast-xml-builder to >=1.1.7 (CVE-2026-44665) ([0dcb37f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0dcb37f758ac12bc0f59a881035db38acf07b21c)), closes [HI#severity](https://github.com/HI/issues/severity)


### Features

* Bump Versions ([1e837e2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1e837e24da0a0c9f4b52b584ac811be762d8f9ec))

## [3.114.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.114.5...v3.114.6) (2026-05-08)


### Bug Fixes

* **ai-ready:** serve skill markdown at /skill (not /SKILL.md) ([c238f5b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c238f5b24d540bbc2ae774ee559ac263d141fad2))

## [3.114.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.114.4...v3.114.5) (2026-05-08)


### Bug Fixes

* **ai-ready:** close 2 last-mile gaps from isitagentready scan ([98db047](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/98db0471f9c98e8118e1617c4ecbb2e591cfae33))

## [3.114.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.114.3...v3.114.4) (2026-05-08)


### Bug Fixes

* **ai-ready:** writable SQLite path + working markdown negotiation ([1a87be8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1a87be8074fc7a5212d3daf66d45070fc588822f))

## [3.114.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.114.2...v3.114.3) (2026-05-08)


### Bug Fixes

* **ai-ready:** set event._path when rewriting URLs in markdown plugin ([bc49dcb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bc49dcb5baa8b7f24e2237ee18e85a9070f3194f))
* **ai-ready:** unblock CI native build, add OAuth/MCP/WebMCP discovery ([69a81ad](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/69a81ad76e93262028b7e9e814441b07909d18b3))
* **docker:** also copy pnpm-workspace.yaml in builder stage ([4e08874](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4e08874d6bf3f277604a8ec7608238f6651f812b))

## [3.114.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.114.1...v3.114.2) (2026-05-08)


### Bug Fixes

* **ai-ready:** install better-sqlite3 and add agent discovery routes ([32dc178](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/32dc178b108019cecfa9697f6a0332991ac3fb63))

## [3.114.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.114.0...v3.114.1) (2026-05-07)


### Bug Fixes

* **meta-pixel:** use useScriptTriggerConsent as the binary script-load gate ([#6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/6)) ([5b1882a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5b1882a308bf22d7eb6fddd29cbd951fb45ecf64))

# [3.114.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.113.0...v3.114.0) (2026-05-06)


### Features

* Bump Versions ([cbeb619](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cbeb6196dcf0195d43e0017cb6d98f33647b2eac))
* **cookies:** replace floating control button with footer + burger triggers ([2d73d8a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2d73d8a78ce81a118cd52a78c4ed7ac8394193ac))
* **home:** replace infinite scroll with load-more + device-aware page size ([86767cf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/86767cf765fe09afe97251d931c90d91bb4f7ba6))

# [3.113.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.112.0...v3.113.0) (2026-05-06)


### Bug Fixes

* **checkout:** preserve saved-address region across country watcher ([ccff56b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ccff56b3b4b2c6053f41a5769287325ca807b105))


### Features

* **burger-menu:** add mobile burger menu with logo, register CTA, cart badge ([9d6b271](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9d6b27113c215e1a6b410f39959cc486031319e6))
* **burger-menu:** mount PageBurgerMenu on mobile/tablet header ([d9de9b7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d9de9b7c1a06dd713416eac26a9318b6622a8a59))
* **probe:** add Nitro-only /api/_alive endpoint for liveness probes ([ba17886](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ba1788665f3464dd1df9469172a8abea3ca05181))

# [3.112.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.111.3...v3.112.0) (2026-05-06)


### Bug Fixes

* **meta-pixel:** rename env var to match runtimeConfig auto-override path ([2056bbe](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2056bbefb8d9b72ee29b9507e8849e60e5f7bc59))


### Features

* **cache:** admin cache purge endpoint ([#5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/5)) ([5d451f5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5d451f5c9de727101eac28df22d0a00d585358e2))

## [3.111.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.111.2...v3.111.3) (2026-05-04)


### Bug Fixes

* **ci:** docker trivy scan reports without gating push ([6552818](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6552818dc9cd0a854cbeab03f59a87dbe8b02e29))

## [3.111.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.111.1...v3.111.2) (2026-05-04)


### Bug Fixes

* **deps:** override CVE-fixed transitive packages ([8cf3f8c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8cf3f8c0f7794b23e1cf3fa4826fd41f48dade80))
* **form:** preserve $attrs.class on DynamicForm SSR pass ([3d0f5e9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3d0f5e9ce6937f22ce2b11c64a45ca0de37db4bc))
* **products:** align sort dropdown values with Django's ordering_fields ([507ca3b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/507ca3b33162b8a9351c36e105c11d587accbbbe))
* **security:** override lodash CVE + ignore-unfixed on docker scan ([8c409d6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8c409d6d65c87b4df4788026f36ef67921a9d736))
* SSR/CSR hardening, SEO, PWA, security pass ([6bb588a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6bb588a0042b92e629b963af6eafd480c524644a)), closes [#fallback](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/fallback)

## [3.111.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.111.0...v3.111.1) (2026-05-03)


### Bug Fixes

* **checkout:** derive main address from saved-list, drop /api/user/main-address proxy ([ef095f2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ef095f2315b1391c5470c550cf354a371b7e7a72))

# [3.111.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.110.3...v3.111.0) (2026-05-02)


### Features

* **checkout:** pull Μεταφορικά from /api/v1/shipping/options (live ACS quote) ([a4bd26a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a4bd26a2ede5591736d41d53173a0af7114352ac))

## [3.110.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.110.2...v3.110.3) (2026-05-02)


### Bug Fixes

* **openapi:** regenerate Nuxt types from current Django schema ([ae16a5e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ae16a5e215cd35016219b661776dac7bc7a4daea))

## [3.110.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.110.1...v3.110.2) (2026-05-02)


### Bug Fixes

* types ([9161234](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/916123487bdc0c4cffb28498e11814efd94d7374))

## [3.110.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.110.0...v3.110.1) (2026-05-02)


### Bug Fixes

* comprehensive audit hardening pass ([#4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/4)) ([d4837f9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d4837f9b625c09f140346dbda67c5b7c53341f73))

# [3.110.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.109.0...v3.110.0) (2026-05-01)


### Features

* **analytics:** GA4 ecommerce event tracking ([cdeef4c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cdeef4c356f0f0e83bb65d4d08476309890de0ae))
* **checkout:** show selected shipping method recap on payment step ([5b85469](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5b854694046025cfa851e846fd3628438db7a317))

# [3.109.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.108.0...v3.109.0) (2026-05-01)


### Features

* **meta-capi:** server + browser Meta Pixel integration ([e2de4f6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e2de4f65a8cdc1a8f508dd7e802caff159ca8785))

# [3.108.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.107.1...v3.108.0) (2026-05-01)


### Features

* **checkout:** allow BoxNow + COD combo (PAY ON THE GO) ([8fb8dcb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8fb8dcbc84e4aeff960ccdd465e7ede8a9cb99f1))

## [3.107.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.107.0...v3.107.1) (2026-05-01)


### Bug Fixes

* **checkout:** map ACS resolvedArea to place (Περιοχή), not city (Πόλη) ([2201045](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2201045087c4480fd0850a5dc2a02f35939a566f))

# [3.107.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.106.1...v3.107.0) (2026-05-01)


### Bug Fixes

* **auth:** thread explicit-logout intent through auth:change hook ([ffb5f03](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ffb5f0363df858cd006d3f6912eff413da721bed))
* **checkout:** fetch bulk lockers on first modal open with default map tab ([e76bbad](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e76bbad64e8f39108af7b570117981da96684f84)), closes [#5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/5)


### Features

* **checkout:** capture ACS routing metadata when shopper applies address suggestion ([c743803](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c743803bfc10d4fc1b6396fe61409613a206bd14))

## [3.106.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.106.0...v3.106.1) (2026-05-01)


### Bug Fixes

* **checkout:** repair empty Smartpoint map + drop duplicate /api/pay-way fetch ([82f6871](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/82f687148fbaad80318d32786b16c5d1f3555b46))

# [3.106.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.105.2...v3.106.0) (2026-04-30)


### Features

* **order:** consume paymentStatusDisplay + cancellation + isOnlinePayment ([07d5635](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/07d56350839f2ac7c7b246b464988ae17550a82f))

## [3.105.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.105.1...v3.105.2) (2026-04-30)


### Bug Fixes

* **checkout:** re-validate locker field on selection and stretch picker map ([e158a01](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e158a0100dddd774152942544868235fb826506b))

## [3.105.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.105.0...v3.105.1) (2026-04-30)


### Bug Fixes

* **shipping:** unblock empty Smartpoint map and clean checkout UX bugs ([06dc964](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/06dc964b8f27058eb3936f1e1ff09cec275ebefd)), closes [#default](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/default)

# [3.105.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.104.1...v3.105.0) (2026-04-30)


### Features

* Bump Versions ([5ef1a44](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5ef1a442e4ec9f3f11355ec9f82f8ed0235211fd))

## [3.104.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.104.0...v3.104.1) (2026-04-30)


### Bug Fixes

* openapi schema ([379a2af](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/379a2af2f436da881fbbf5d90e7a292658211cfa))

# [3.104.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.103.6...v3.104.0) (2026-04-30)


### Features

* **seo:** integrate nuxt-ai-ready for AI/LLM discoverability ([9104c6e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9104c6e8187ed628543e018c54151a790d30d2af))

## [3.103.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.103.5...v3.103.6) (2026-04-30)


### Bug Fixes

* **shipping:** label routes return Buffer, not Blob, for Nitro binary send ([3f966c2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3f966c27dfbe2320dae48c4f3f843be1eb305d2e))

## [3.103.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.103.4...v3.103.5) (2026-04-30)


### Bug Fixes

* **shipping:** correctness + UX fixes across checkout and order tracking ([5ac0d3f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5ac0d3f42634a4b47d218373876761294efaae85))

## [3.103.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.103.3...v3.103.4) (2026-04-30)


### Bug Fixes

* **checkout:** work around @nuxtjs/leaflet markercluster constructor bug ([810adc0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/810adc069cb88ddaa477c49283ec9cb5112ad0c1))

## [3.103.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.103.2...v3.103.3) (2026-04-30)


### Bug Fixes

* **checkout:** map renders correctly when its tab activates ([f5b63fb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f5b63fb759ae776df4f9d005bd134edee8ef3aed))

## [3.103.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.103.1...v3.103.2) (2026-04-30)


### Bug Fixes

* **shipping:** bulk lockers endpoint — match Django's camelCase response ([38de82d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/38de82d26faea526e55003bc4b05cb78126d74af))

## [3.103.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.103.0...v3.103.1) (2026-04-30)


### Bug Fixes

* **checkout:** drive country→region cascade from a Vue watcher ([c3e304e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c3e304eabf391a81202c33a0390872dada98fc4f))

# [3.103.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.102.1...v3.103.0) (2026-04-30)


### Bug Fixes

* **checkout:** use auto-imported useLMarkerCluster instead of dist path ([58a069d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/58a069d60b33745e83a8cde308e875cf94603c58))
* **shipping:** static imports in registry — Nitro can't run import.meta.glob ([509d178](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/509d178c67db536d2e1c996c327a9f3cd979b773))


### Features

* **checkout:** @nuxtjs/leaflet map view in the locker picker ([06bc902](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/06bc9024aa26985f036a5c4f60b4c0fb8abe6a55))
* **checkout:** symmetric carrier registry + generic locker picker ([60c8ddb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/60c8ddb9efb23031b5e985f5d6c61044f260d8fc))

## [3.102.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.102.0...v3.102.1) (2026-04-29)


### Bug Fixes

* **checkout:** drop explicit #shared imports from ACS components ([468bb09](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/468bb0949c7daa058a67440f0db95514ba509789)), closes [#shared](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/shared)

# [3.102.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.101.0...v3.102.0) (2026-04-29)


### Features

* **checkout:** wire ACS Courier flow into checkout and order tracking ([fd6c885](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fd6c88516899562bc022c854304b68132431156f))

# [3.101.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.100.0...v3.101.0) (2026-04-28)


### Bug Fixes

* **checkout:** country→region cascade + StepShipping toggle test fixes ([7631fe7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7631fe7d4cdb669d419371ca82a323dfe250069b))


### Features

* **checkout:** wire BOXNOW_ENABLED toggle to hide BoxNow option ([cfe9e83](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cfe9e832bbce316b3627b2b4e3abb15185be123a))

# [3.100.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.99.1...v3.100.0) (2026-04-28)


### Bug Fixes

* pnpm lock update ([4a3622a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4a3622aaa1d498d15d043fd244e2576f701959cf))


### Features

* Bump Versions ([8b8757c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8b8757c307c41565ffdbf4d42773bbad9d3d372c))

## [3.99.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.99.0...v3.99.1) (2026-04-28)


### Bug Fixes

* **checkout:** include shippingMethod in initial PayWay fetch + cache key ([6c61254](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6c612546fb1667f596b0efd2ec66acfa54213bc6))

# [3.99.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.98.2...v3.99.0) (2026-04-28)


### Features

* **checkout:** BoxNow parcel-locker shipping integration ([3e584f1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3e584f1535a05913acb95f3785d65c80eadc5f43))

## [3.98.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.98.1...v3.98.2) (2026-04-27)


### Bug Fixes

* seo ([1e50e69](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1e50e692b8d9e72fa2b23f2e67a54b827a5c9f9b))

## [3.98.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.98.0...v3.98.1) (2026-04-27)


### Bug Fixes

* **auth:** remove duplicate session-expired toast and silence on user logout ([81272b2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/81272b223daf7affc3cd197919d2ddb82ff0180e))

# [3.98.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.97.0...v3.98.0) (2026-04-25)


### Features

* **home:** gate Recently Viewed rail on RECENTLY_VIEWED_ENABLED ([c52dccd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c52dccd152ebb26e151ca37bcc578c80c1800354))

# [3.97.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.96.1...v3.97.0) (2026-04-25)


### Features

* **product:** gate price-drop CTA on admin flag + regen OpenAPI ([ea7634a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ea7634aed8de51743bb4a28ca23a3c7d57417bf4))

## [3.96.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.96.0...v3.96.1) (2026-04-25)


### Bug Fixes

* remove payment badges ([c12e675](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c12e675c02edc59adde5db2b48e20ffeede69f9f))

# [3.96.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.95.1...v3.96.0) (2026-04-25)


### Features

* mobile UX, SSR auth forwarding, OpenAPI regen, ws ticket fix ([c90c247](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c90c24794fcf993ae9bd80823bc393e3e3d83101))

## [3.95.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.95.0...v3.95.1) (2026-04-24)


### Bug Fixes

* **order:** drop duplicate local cancel toast ([a11a21b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a11a21b1cd7eba69c3d81f2f19a7e295728e022f))

# [3.95.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.94.2...v3.95.0) (2026-04-23)


### Features

* **checkout:** gate B2B invoicing + self-gate LoyaltyRedemption ([799b130](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/799b1306210b0ca76cf90deb9285fec3e4d75819))

## [3.94.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.94.1...v3.94.2) (2026-04-23)


### Bug Fixes

* **icon:** inline iconify JSON into server bundle for Node 24 ([58c5e64](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/58c5e64536998fb5ba4a98e81785f4e97e082c34))

## [3.94.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.94.0...v3.94.1) (2026-04-23)


### Bug Fixes

* **openapi:** stable enum names + unblock openapi-ts codegen ([4c40919](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4c409199b45aff6225b3501b2a98c666fe6fc373))

# [3.94.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.93.2...v3.94.0) (2026-04-23)


### Features

* **checkout:** B2B billing — ΑΦΜ field + invoiceType toggle ([afb42fd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/afb42fd890da6d149e9bc83f406c32a1eaadaa00))

## [3.93.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.93.1...v3.93.2) (2026-04-22)


### Bug Fixes

* **orders:** align stepper flow with backend OrderStatus enum ([8fe9735](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8fe9735d3f0f97867c29b220aaf622412d2b47b5))

## [3.93.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.93.0...v3.93.1) (2026-04-22)


### Bug Fixes

* signup form loading ([a599f8f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a599f8f2261db08e9da5125064658fe4a13d1cf6))

# [3.93.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.92.1...v3.93.0) (2026-04-22)


### Bug Fixes

* **frontend:** useI18n scope + defer favourites fetch past hydration ([1402f3a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1402f3a1a28375d714b5a9802f0f3b54f070d172))
* **notifications:** self-heal store + correct i18n labels surfaced by live testing ([17a64b1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/17a64b13a4ca4b3d58ca163b6350a6edf8bb1a26))
* orders/address showing at user profile ([3db60df](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3db60df49e137a00cefa835134b39fb6eccb0fa7))


### Features

* **gdpr:** privacy page with async export + typed-DELETE erasure modal ([c73f957](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c73f95744c3566a58365dc2c68d47fa162fa0862))
* **notifications:** live in-app notifications + dedicated page ([5a36bbb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5a36bbb861419ce47bcc802a77bf1c61b695303b))
* **orders:** download PDF invoice from the order detail page ([11c303e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/11c303eefd86d6ab6dbcb2e47aa793c6647dccd5))

## [3.92.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.92.0...v3.92.1) (2026-04-21)


### Bug Fixes

* recently viewed ([3194b60](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3194b60713960fe971bf4f42dd8086d58ec9f425))

# [3.92.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.91.0...v3.92.0) (2026-04-21)


### Features

* **checkout:** radio-card address picker, save-to-book, SSR-first hydration ([a4e7599](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a4e759960f98954ca005fd464a6d561bb30640dc))

# [3.91.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.90.2...v3.91.0) (2026-04-20)


### Features

* **phase-1:** checkout prefill, reorder, recently viewed, notify-me, polish ([075b10e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/075b10e6a8f0e0e8df40f7424a3edccac2ea431c))

## [3.90.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.90.1...v3.90.2) (2026-04-20)


### Bug Fixes

* UI ([d28e5e7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d28e5e7b9c4a5eb665b357db29c7deaae7e8b672))

## [3.90.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.90.0...v3.90.1) (2026-04-20)


### Bug Fixes

* **i18n:** quote phone_placeholder and backfill genuinely missing keys ([6fb132c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6fb132cc06ec01b35d634fa55368133e99eebc57))

# [3.90.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.89.1...v3.90.0) (2026-04-20)


### Bug Fixes

* **cart:** import h3 cookie helpers explicitly for unit-test env ([cc3117d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cc3117d2197ecfebb765750e5b8829322e8bf6c2))


### Features

* **hardening:** sanitize product html, boundary checkout, guest cart fallback ([572f659](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/572f65966a9cbb3d1e665f000100d15bfc67b512))

## [3.89.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.89.0...v3.89.1) (2026-04-20)


### Bug Fixes

* product description ([14ba230](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/14ba23033c5e6befeafd8e6406cd789800f5d5f1))

# [3.89.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.88.4...v3.89.0) (2026-04-20)


### Features

* Bump Versions ([18b9ed9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/18b9ed979d7617613d0d9e0c2eb5132f8ef22030))

## [3.88.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.88.3...v3.88.4) (2026-04-19)


### Bug Fixes

* **title:** cart and checkout page titles render correctly ([99ff993](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/99ff993e1ae191871192ddca56f15aecac9cbd87))

## [3.88.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.88.2...v3.88.3) (2026-04-19)


### Bug Fixes

* **icons:** keep iconify fallback server-side to satisfy CSP ([c4b871f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c4b871fbfd750f4db3f366eac37a1f9065d88488))

## [3.88.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.88.1...v3.88.2) (2026-04-19)


### Bug Fixes

* **checkout:** a11y + hydration mismatches on /checkout ([420239f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/420239f9701f8fca2da147021900bf3395a0472e))
* **trust:** drive PaymentBadges from the /pay-way backend ([ea2847e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ea2847e1a8076f7b0dc4c6eef720eafd7d733152))


### Reverts

* **nav:** drop S2D-21 header hide-on-scroll ([30b60a6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/30b60a69140430a5a16b68592d4092667565bb4f))

## [3.88.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.88.0...v3.88.1) (2026-04-19)


### Bug Fixes

* **lottie:** rename LazyLottie → Lottie to avoid Nuxt reserved prefix ([bb25fcd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bb25fcdebf222b8e2f36d9c672eba7ce5cbf04cf))
* UI ([c96da67](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c96da67039c56ffc17ff69ec7d321d66274f9975))

# [3.88.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.87.0...v3.88.0) (2026-04-19)


### Features

* **nav:** sprint 2D header + nav + socials + notifications polish ([db0e949](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/db0e949e030872fc9974bdbf496fa0f7181ae257))
* **pdp:** sprint 2C product-page UX polish ([6a6d722](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6a6d722ac2600d41d0047b5c62f033fad533e48a))
* **ux:** sprint 2E+F — cart empty state + lottie 404 ([8b69782](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8b69782b82fb41f60f117f005f47ca81a71dad17)), closes [#fallback](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/fallback)

# [3.87.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.86.0...v3.87.0) (2026-04-19)


### Features

* **cart:** sprint 2B cart UX + trust signals ([71f6b79](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/71f6b79d072e8ef283defd157fbace802bfd4e90))

# [3.86.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.85.1...v3.86.0) (2026-04-19)


### Features

* **forms:** sprint 2A greek-market form overhaul ([71793e3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/71793e3b3d78506ccac779b2b6c7c360f350bd50)), closes [hi#impact](https://github.com/hi/issues/impact)

## [3.85.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.85.0...v3.85.1) (2026-04-19)


### Bug Fixes

* **a11y:** sprint 1 critical accessibility + legal compliance pass ([b37687c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b37687cfe30ed4da7565027ef6d4e06a63a5f433)), closes [#003DFF](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/003DFF) [#0028B3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/0028B3) [#3364FF](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/3364FF) [#8FB0FF](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/8FB0FF)

# [3.85.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.84.4...v3.85.0) (2026-04-19)


### Features

* low-stock scarcity badge, trending + recent searches, product-alert proxies ([8e1c952](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8e1c952aece9c7d38b7f783015eacd25c94ca0c5))

## [3.84.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.84.3...v3.84.4) (2026-04-19)


### Bug Fixes

* **i18n:** populate shared breadcrumb locale keys ([9ff3e09](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9ff3e09acde5814470bbc05fc28dc5d38986ed60))

## [3.84.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.84.2...v3.84.3) (2026-04-19)


### Bug Fixes

* **auth:** read CF-Connecting-IP for real client IP through klipper-lb SNAT ([ce0a02f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ce0a02f640ab82bb78ae94308ad862ca9ace6831))

## [3.84.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.84.1...v3.84.2) (2026-04-19)


### Bug Fixes

* **auth:** forward X-Real-IP to Django for allauth session tracking ([ff66ba5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ff66ba5024870b86f1b610410b9e3ad517ba0a75))

## [3.84.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.84.0...v3.84.1) (2026-04-19)


### Bug Fixes

* lint ([b3a9932](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b3a9932eb3e8aac533b59d3cd86a0514078f5c3d))

# [3.84.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.83.0...v3.84.0) (2026-04-18)


### Bug Fixes

* **i18n:** defer useI18n() in useUserLanguage, gate syncFromUser to client ([fa7f94f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fa7f94fe813bcb79fe480843e162d3b41d1a1fb6))
* schema ([f8e5067](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f8e5067ec9f7d291c69afe02434e32e59f266580))
* **test:** resolve ~~/i18n/locales alias in unit vitest + guard event.context reads ([e53c80b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e53c80b3ad08b7c9d518efcd739e5bcaaddfd020))


### Features

* Bump Versions ([227d44c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/227d44c6c5229c79bb51d7184ebe4eb3612ed203))
* **i18n:** unify locale switcher and settings with backend language_code ([2209caa](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2209caa240793c1cc4090c733ef91c9a95e34b7c))

# [3.83.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.82.1...v3.83.0) (2026-04-17)


### Bug Fixes

* audit fixes — SSR guards, cache name collisions, session rebuild ([b1dc45c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b1dc45cd59175511843edaa09a00318e845a4474))


### Features

* **auth:** WebSocket ticket fetch replaces Knox token in URL ([289d692](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/289d692b7c7373e6a8d70b3feee003036365e242))
* **checkout:** SSE payment-status stream with poll fallback ([d64867b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d64867b94b018ea08ff7c90fda221b488f2816d8))

## [3.82.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.82.0...v3.82.1) (2026-04-17)


### Bug Fixes

* **checkout:** throw explicitly when retryPayment response lacks clientSecret ([46b0b91](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/46b0b9178ca64e1cebec75fc77e46ccdc3b58faf))

# [3.82.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.81.7...v3.82.0) (2026-04-17)


### Features

* **checkout:** add retryPayment composable + server route ([f3f7224](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f3f722485675953053aadba5c8b0c719a50b3635))

## [3.81.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.81.6...v3.81.7) (2026-04-16)


### Bug Fixes

* csp ([6bddbaf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6bddbaf6b59dc2e82639b463fd614dff022e98ca))

## [3.81.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.81.5...v3.81.6) (2026-04-16)


### Bug Fixes

* blog category image ([66ee6e4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/66ee6e4ebd0b0f329c62aa54b7f0dad1cd05fb79))

## [3.81.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.81.4...v3.81.5) (2026-04-16)


### Performance Improvements

* **home:** drop double hero preload, inline category icons, add manifest + a11y ([5987eaf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5987eaf58eb803c70d0314c242a0a23916e0acfe))

## [3.81.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.81.3...v3.81.4) (2026-04-14)


### Bug Fixes

* **viva:** full checkout flow fixes — headers, guest UUID, cart clearing, error feedback ([707c643](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/707c643a53318a4e1ac1485dea61dddf6390adce))

## [3.81.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.81.2...v3.81.3) (2026-04-13)


### Bug Fixes

* **cache:** fix auth cache poisoning, missing getKeys, and excessive staleMaxAge ([7a94880](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7a948806654d0699ae4ccad976192a2c0502c58f))

## [3.81.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.81.1...v3.81.2) (2026-04-13)


### Bug Fixes

* **server:** use configured Django hostname for X-Forwarded-Host in all header builders ([ef0dee8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ef0dee81dc27eba9e9c126b1fb4c1d71d1daded3))

## [3.81.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.81.0...v3.81.1) (2026-04-13)


### Bug Fixes

* generate schema ([155ea15](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/155ea157e259bf4e61845d0eb3694c6e01f12870))

# [3.81.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.80.0...v3.81.0) (2026-04-13)


### Bug Fixes

* **checkout:** resolve payment race conditions, SEO issues, and cross-service UUID forwarding ([92a6ea1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/92a6ea13990822efe3ec0388ca150889332412ab))


### Features

* Bump Versions ([9b36ca2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9b36ca2f680504b6cc7e0b52dc5ccd307a008739))

# [3.80.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.79.1...v3.80.0) (2026-04-10)


### Features

* Bump Versions ([05ad015](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/05ad015164f1a451bac112469d112eab7d9b76a5))

## [3.79.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.79.0...v3.79.1) (2026-04-06)


### Bug Fixes

* **server:** inject X-Forwarded-Host so Django builds public URLs ([97652f5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/97652f57a3b4149cfa9d74121582bd62fc8f0855))

# [3.79.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.78.2...v3.79.0) (2026-04-05)


### Features

* Update schema ([5da0573](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5da0573bbca6ad066dc3316fbe67ce12e907a4fc))

## [3.78.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.78.1...v3.78.2) (2026-04-04)


### Bug Fixes

* update server routes to match regenerated OpenAPI schema names ([0b73851](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0b7385108009499143f3990733f193847acc0b71))

## [3.78.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.78.0...v3.78.1) (2026-04-04)


### Bug Fixes

* replace `any` with proper types in utility functions ([7d8c783](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7d8c78381b755881d54e6c8c8b82fbd2daf6b32d))

# [3.78.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.77.0...v3.78.0) (2026-04-04)


### Features

* harden security, optimize caching, and bump dependencies ([8be1b10](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8be1b107a5fbc6825a8533fd423fca08c936e6a2))

# [3.77.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.76.1...v3.77.0) (2026-03-31)


### Features

* Bump Versions ([ff58b49](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ff58b49e3ed9e3cb6ca11ae1879ada57ef1e8fbd))

## [3.76.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.76.0...v3.76.1) (2026-03-28)


### Bug Fixes

* **cart:** support authenticated and guest carts with proper cleanup ([615b8d4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/615b8d4e4b22fc4c1407ed95f65153d4c296517b))

# [3.76.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.75.5...v3.76.0) (2026-03-27)


### Features

* Bump Versions ([07e532b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/07e532b3220484b1106cc9b51ff714b96bc59187))

## [3.75.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.75.4...v3.75.5) (2026-03-23)


### Bug Fixes

* checkout locales ([27444d0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/27444d057a100b51d3c8ed9e7e35d14f174dc436))

## [3.75.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.75.3...v3.75.4) (2026-03-23)


### Bug Fixes

* sharp ([e92c1fd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e92c1fd7dec74e991649ffad5c89373c1a3e1233))

## [3.75.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.75.2...v3.75.3) (2026-03-22)


### Bug Fixes

* vips ([2c5e421](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2c5e421fafa37ff31ec162f2d9fe55f654eb74e3))

## [3.75.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.75.1...v3.75.2) (2026-03-22)


### Bug Fixes

* ci ([7d86e1f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7d86e1ff873e5bfed021ebb97ed17ab8db8009a7))

## [3.75.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.75.0...v3.75.1) (2026-03-22)


### Bug Fixes

* prerender ([dd11f8f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/dd11f8fadd7ef9502f099f38083b8b247efd146c))

# [3.75.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.74.0...v3.75.0) (2026-03-22)


### Features

* code cleanup ([7b13231](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7b1323137c2c46e45717ea3f2c84fd17e52dc3fe))

# [3.74.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.73.6...v3.74.0) (2026-03-01)


### Features

* Viva Wallet ([971413e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/971413ef34028ba9a98512f2f7b1bfc891c24bc4))

## [3.73.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.73.5...v3.73.6) (2026-03-01)


### Bug Fixes

* tiers.get.ts ([16d8e7e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/16d8e7ead60b9d2ac7260e38e62e90f8b03bd35e))

## [3.73.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.73.4...v3.73.5) (2026-03-01)


### Bug Fixes

* config.get.ts ([83ddd09](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/83ddd0900a3722310ab944ca96aae78579712bf3))

## [3.73.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.73.3...v3.73.4) (2026-03-01)


### Bug Fixes

* **auth:** prevent instant logout and Cloudflare 403 ([98c84ca](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/98c84ca3368c071996b574a73de9ba5fc08ca307))

## [3.73.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.73.2...v3.73.3) (2026-03-01)


### Bug Fixes

* Update redis password ([7207324](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/720732406e6155eaefbb94efddbbc7fdcf45ed56))

## [3.73.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.73.1...v3.73.2) (2026-02-28)


### Bug Fixes

* locales ([72cfa47](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/72cfa4797ee22d342dfbfbb75c84ad0d890765e6))
* UI ([ec366f4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ec366f4dcd1668cbe8e837418ad30c746268652e))

## [3.73.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.73.0...v3.73.1) (2026-02-28)


### Bug Fixes

* security minor issues ([2519493](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2519493e158c44303c74447d266f5a5736e4a473))

# [3.73.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.72.1...v3.73.0) (2026-02-28)


### Bug Fixes

* add default fallbacks for Redis port and TTL env vars ([ce582aa](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ce582aa813af1bf3b60091fe44d32a97d2d12991))
* add input/output validation to all loyalty API routes ([cc023ee](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cc023ee5965dad921206392a93b2f598b2996725))
* add requestIdleCallback fallback for Safari compatibility ([6f74721](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6f74721be9afe52bbd6263fea37befb4ecd1e76f))
* **auth:** harden security and fix auth state change handling ([2969c24](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2969c247eaf16adabdbdb0ae78b39503c5a4617d))
* await parseDataAs and handleError in orders UUID route ([317e487](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/317e487d579e56a006beed3ddb65958878d851c4))
* **ci:** Bump Versions ([f7f1d1e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f7f1d1e2869ae42f88f551db2ba4a10f5e59df31))
* correct enabled.value check and add request headers in cart store ([045440e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/045440e30e32163b4824e8bf6092b9864c903277))
* correct ogImage cache TTL and password schema descriptions ([9c74490](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9c74490c070842e480bb8ec10c7e9425e028134f))
* eslint readded ([087f5d6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/087f5d63953f80ed1806d3d8a51bb9446159469c))
* harden search page keydown guard for textarea and contenteditable ([550cc4d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/550cc4d9438d9532816ec4cc5b93b248e3a5c1d8))
* **i18n:** restrict SUPPORTED_LOCALES to only el ([86ce6d7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/86ce6d79b4b2be74e3345fa80c634be444b39f9c))
* improve image alt text for accessibility ([09ae760](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/09ae76032a4674e293ce92950933e6fb41fe1f9e))
* include AllAuthResponseError in \$authState type declaration ([aacc67a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/aacc67a870e885eae51e88bdc1658771e9fa4137))
* lint ([eef2bcd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/eef2bcdf840699522efd80164e0a1b94f9bd9fdb))
* make useSticky SSR-safe and remove auth state console.info ([85aebd8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/85aebd89d26f4aeaab5d2ccab547e84ce526f0ec))
* Packages ([ce526d4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ce526d4bca37c79c348935f9c357e026203585ae))
* prevent component render blocking from async data fetching ([83349ec](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/83349ec469235793a5b66c41669b3852fe6669a4))
* product page SEO improvements and Schema.org review data ([b614588](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b61458851e791ab5a0a710c2b49e10186d281eb4))
* remove 400ms delay and fix logout redirect in auth plugin ([cae66e5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cae66e5828a338dfbff7770d388393a403e974a3))
* remove dead clearUserSession and fix double parse in allauth routes ([286c9e7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/286c9e7898de484e688758fc01cf8350d6aa730b))
* remove undeclared quantity prop from QuantitySelector usage ([0f5fec5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0f5fec582f195c763dd83fe84bf15b55f4dc09f5))
* rename blog post detail cache key and remove dead code in cart check ([9a7b1cc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9a7b1cc82c0839eda15f6f609af5d563f932a7b1))
* replace hardcoded strings with i18n translations ([4c32171](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4c321716a34ef17f04c76f84087aed22d6339b97))
* replace onUnmounted-inside-onMounted with useEventListener in search page ([6c70aff](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6c70affcdd59d23dbe6ef2619584bace8900d071))
* replace useFetch with $fetch and fix 15ms timeout in app store ([7807564](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7807564217ef3f44bbe4c42fbbeeee8d20917bc6))
* replace watchEffect prop mutation with computed and fix emit ref bug ([fb54cb3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fb54cb35b1679fb1895e2416bffc9d38cfaec41e))
* resolve vue-tsc type errors in ImgWithFallback and product page ([ae61a38](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ae61a38a15a57b7eb7d8b498e62f3c8cdc3722ad))
* **security:** add auth headers to order-items API routes ([ccbf0e6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ccbf0e69bf31e89ee2519eab163f588f1bfc5cf3))
* **security:** remove access token plaintext logging ([13b7cf3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/13b7cf358df7ec2f3657a4cf7596d3ed38728894))
* **security:** remove credential values from error log output ([ab3d2de](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ab3d2de6a538c6e04a992a03eec951340374b44f))
* **security:** replace v-html with text interpolation in notifications and review ([d368afd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d368afd3dd6f08b758cb6aa5d0213a76b3fe9283))
* **security:** store OAuth tokens in server session instead of URL params ([0ebac14](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0ebac14d04bb5519a732496342e2e7a30988756b))
* **security:** use replaceUserSession to clear OAuth params after reading ([d836007](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d8360074b95a4104d64bbee4a1fe734ee711bb62))
* **security:** use session provider value in OAuth callback, fix lint warning ([4238c14](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4238c14c07122fd447331e732d1f93bcf4376c39))
* skip HTML comment purging in development mode ([d47f876](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d47f876a72f88757d84f178adf4da53516d92d43))
* **stores:** fix prerender 500 by serializing store errors ([1bbfaf4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1bbfaf409df767a5b1ffa72e20d92fbdcf1013b5))
* swap THEME_COLORS backgroundDark and backgroundLight values ([a10f6f4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a10f6f4d07d0aa3c036de5e4df0b63b816784be3)), closes [#ffffff](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/ffffff) [#1a202c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1a202c)
* **test:** bridge nuxtApp.\$i18n when @nuxtjs/i18n fails mid-setup ([18d8730](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/18d8730287dbec86c354793aa76d2f3cd069734a))
* **test:** resolve vue-i18n@11 $i18n getter conflict in nuxt tests ([7883eea](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7883eeaa9e6385b173f4681b5dd2cecb09d2020c))
* throw RSS createError and remove hardcoded Server-Timing header ([86bb851](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/86bb8513bac11ebcde4e2a8d09f1654d937c040d))
* use distinct icons for liked/favourited toggle states ([482480d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/482480d09682712b8bb756e059e532e2e3892bb5))
* use fire-and-forget pattern for checkout reservation release ([7572eae](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7572eaec36fe35d65fa1f2d7d12d8a7f7c538b32))
* use post.id instead of index as v-for key in blog posts list ([81ac10e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/81ac10e80471a619ef9d8a196dc91ba5d4458b72))


### Features

* Claude ([7cd8d1a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7cd8d1a466362f527f1db3d7591fb944e4ec3ed3))
* integrate evlog structured logging across app and server ([8224918](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/822491873efe2cf88bb6d60b8712c8e903f2d06e))


### Performance Improvements

* add SWR caching, parallel fetches, SSR guards ([6bd5743](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6bd574341d7f427efc904bb30f80aa8275269abb))

## [3.72.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.72.0...v3.72.1) (2026-02-11)


### Bug Fixes

* product og image ([e06258e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e06258e6aa850bf7eaf4e06ac5a4537e532f8bfd))

# [3.72.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.71.3...v3.72.0) (2026-02-11)


### Features

* loyalty progress ([3253173](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/32531730a44a87e21cc8611686e24d1b25a31e0c))

## [3.71.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.71.2...v3.71.3) (2026-02-11)


### Bug Fixes

* ui ([02af711](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/02af7111bb6af18a38af205bbcd8edfc53b878cc))

## [3.71.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.71.1...v3.71.2) (2026-02-11)


### Bug Fixes

* UI ([5291e29](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5291e29c5d87d51c9523bdd4cff0ed300677257e))

## [3.71.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.71.0...v3.71.1) (2026-02-11)


### Bug Fixes

* lint ([e89d3a5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e89d3a5eb8fa86617a2c2ccb4d93f9314d465de3))

# [3.71.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.70.0...v3.71.0) (2026-02-11)


### Features

* bump versions ([f77a261](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f77a2611190faf833148ff2fa015a1ddce70000c))

# [3.70.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.69.0...v3.70.0) (2026-02-10)


### Features

* loyalty progress ([815eb8b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/815eb8bf03791366e887fd9d817093220b87f2a8))

# [3.69.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.68.0...v3.69.0) (2026-02-10)


### Bug Fixes

* route types ([3ee2102](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3ee2102f3c48dae2576a2c31ef4fbe50e17618b4))
* tests ([61769c6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/61769c67614e90be14772e6c5a5253505c83560e))


### Features

* loyalty progress ([a743b55](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a743b55750d5c4fc32c4c5779bebc67f89360fa6))
* loyalty progress ([1829dda](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1829dda83609a8a8d54dc6d0a015b9690b1b6f9a))
* loyalty progress ([c898907](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c898907e5fd57bcf4eed59c8b10e7d2dfb6ac76d))
* loyalty progress ([8f9d052](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8f9d0520f086871fdb6944403cb0350ee3217804))
* loyalty progress, code cleanup ([c6de698](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c6de698236352a02008fb4deca1a41fcfad4394d))

# [3.68.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.67.0...v3.68.0) (2026-02-09)


### Bug Fixes

* tests ([20ab12f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/20ab12f936644da8e2becf23c1c5303c72a63864))


### Features

* loyalty progress ([7281027](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7281027c262109a98612caab23aae899f0bf147f))

# [3.67.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.66.0...v3.67.0) (2026-02-09)


### Features

* loyalty prototype ([2d47408](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2d474084f3c83eb0820a3bf05419fedc4b10a1d8))

# [3.66.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.65.0...v3.66.0) (2026-02-07)


### Bug Fixes

* versions ([f0b35a4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f0b35a408df3fddf290855b7b1b5be378b546a2a))


### Features

* Bump Versions, generate types ([d803526](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d803526e5d1ae1e43483f1374f85c10a4182c2c6))

# [3.65.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.64.3...v3.65.0) (2026-02-06)


### Features

* Bump Node ([3fb8a9d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3fb8a9db54e7610e65cacefea1fe26ea2bb4d14a))

## [3.64.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.64.2...v3.64.3) (2026-02-04)


### Bug Fixes

* test ([cf47f20](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cf47f20ec68a616389490228cea1531adf3122f1))

## [3.64.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.64.1...v3.64.2) (2026-02-04)


### Bug Fixes

* product UI ([e7c3037](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e7c3037f3cca714dc520b92040adfd0d44da11f3))
* UI improvements ([a44f180](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a44f1803af86c4e5628ed5773b63714d804ac720))

## [3.64.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.64.0...v3.64.1) (2026-02-04)


### Bug Fixes

* clearCartSession ([27ce550](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/27ce55009fa95584c4fa68b2f8df88340da09482))

# [3.64.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.63.1...v3.64.0) (2026-02-04)


### Bug Fixes

* attributes ([99ae83c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/99ae83c67096fbb3226d8711043f9bf6f9f0730b))


### Features

* product attributes ([b099adb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b099adb11e4133420cf8dddaff49af7f2c8c8a0f))

## [3.63.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.63.0...v3.63.1) (2026-02-03)


### Bug Fixes

* product filters ([bbb0af4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bbb0af4860d7f9d5b37beeec22b83bbdf5067e4b))

# [3.63.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.62.1...v3.63.0) (2026-02-03)


### Features

* UI updates ([feeedee](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/feeedeed72c5fce369868e72b1c7c6e9f4be089d))

## [3.62.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.62.0...v3.62.1) (2026-02-01)


### Bug Fixes

* remove useless stuff ([f986137](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f9861374e9d122fa487a6dd9f0e33c7eae96800a))

# [3.62.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.61.2...v3.62.0) (2026-02-01)


### Bug Fixes

* testing ([6a41ae3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6a41ae35b7d65dd143c8576ab28c711ed7ca95b2))
* tests ([8b360dc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8b360dc87b0775a691776471a3cb2a134d4bff5f))
* tests ([1f0cfa9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1f0cfa9ed4ca4856ceb9f744db946939ae1d077d))


### Features

* product listing filters ([0980e14](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0980e1446099456a6d728056d20783608174081d))
* search improve ([a5a93cd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a5a93cdea91a8df4850662278045f0366d28fa27))

## [3.61.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.61.1...v3.61.2) (2026-01-28)


### Bug Fixes

* payment method names ([b027dee](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b027dee676ccb00203e5233ccd2d0aa03a3697dd))

## [3.61.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.61.0...v3.61.1) (2026-01-28)


### Bug Fixes

* remove useless toasts ([fddaba5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fddaba564d721a19d5fb30c3a1c6e6c9c59ce218))

# [3.61.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.60.1...v3.61.0) (2026-01-28)


### Features

* Bump Versions ([7c32800](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7c328005e16b3bcef5129545fb272472036c8902))

## [3.60.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.60.0...v3.60.1) (2026-01-26)


### Bug Fixes

* checkout error messages ([b6254bc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b6254bc868956eea5a987a752a645250184d00e5))

# [3.60.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.59.1...v3.60.0) (2026-01-26)


### Features

* order progress ([348e6fc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/348e6fcbcf7557a2c7b06c9fc8009fb591722ab5))

## [3.59.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.59.0...v3.59.1) (2026-01-21)


### Bug Fixes

* cart/checkou UI related fixes ([fbcf03a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fbcf03a4329269cc7654f9f292ba276a1ce5d07b))

# [3.59.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.58.2...v3.59.0) (2026-01-21)


### Features

* bump versions, clean cart at order creation ([574a6c3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/574a6c3750449a8a84113f3b1f672b39c031ad28))

## [3.58.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.58.1...v3.58.2) (2026-01-18)


### Bug Fixes

* defaults white colors ([36e2878](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/36e28781f77041f25b0670e32d992303b9480ca0))

## [3.58.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.58.0...v3.58.1) (2026-01-18)


### Bug Fixes

* vitals ([858d372](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/858d3723b54dca03649d580825f283b6e03e02b2))

# [3.58.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.57.6...v3.58.0) (2026-01-18)


### Features

* sitemap and rss products ([68ccc8e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/68ccc8e530d308783a6fa8cfd57f9032d4f9a81e))

## [3.57.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.57.5...v3.57.6) (2026-01-18)


### Bug Fixes

* locales ([5ad98ff](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5ad98ffffa8dd406bdcb74b0335deb6d40041e12))
* rss ([a635891](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a635891103da3fce933512ef191cb304b9c22314))
* rss ([7edf052](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7edf0520c2cf03e10a6a219563fcb1b373a6ebf6))

## [3.57.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.57.4...v3.57.5) (2026-01-18)


### Bug Fixes

* cache ([cdc00b8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cdc00b8e5bcebecfb19ef6c6ddd382b5644d43f6))
* og image ([9a965dc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9a965dc5632d0f9fbc8cd5a4f13c48beb1ac3a06))

## [3.57.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.57.3...v3.57.4) (2026-01-17)


### Bug Fixes

* payment icon bg ([0e37a9d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0e37a9ddd8654beb9c614b22184717cc4402609a))

## [3.57.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.57.2...v3.57.3) (2026-01-17)


### Bug Fixes

* payment cost ([bb0524a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bb0524a15ddbbbea180bb830adcca13d13456c02))

## [3.57.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.57.1...v3.57.2) (2026-01-17)


### Bug Fixes

* region no auto select, allow guest users to create_payment_intent and create_checkout_session ([cb20fe3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cb20fe37136dba5c80c2e3b926193abdf98a356d))

## [3.57.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.57.0...v3.57.1) (2026-01-17)


### Bug Fixes

* remove product reviews from UI , Navigate to checkout if cart was empty before adding the first item ([e8314c6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e8314c667f17957f0af2cdcc34a4c4354f6d413c))

# [3.57.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.56.0...v3.57.0) (2026-01-17)


### Bug Fixes

* vitest ([911015c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/911015c7f8c41d60c08b1fc0ea2f1ed0af524384))


### Features

* Bump Versions, Lint fix getKey at API blog categories and posts ([8b2a43a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8b2a43a3d4122863a64bef51afd52e32827bd224))

# [3.56.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.55.0...v3.56.0) (2026-01-08)


### Features

* @nuxt/a11y and server\plugins\http-agent.ts added ([25e395f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/25e395fa7ebfecf1712fd7cd89220dc186d6b353))

# [3.55.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.54.0...v3.55.0) (2026-01-08)


### Features

* Bump Versions ([95f9cfa](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/95f9cfa95288f6566565d0fcbc872c1c0edb6bf8))

# [3.54.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.53.1...v3.54.0) (2025-12-19)


### Features

* Bump Versions ([350a0b0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/350a0b07b05780538342f022852ecbacab730b7d))

## [3.53.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.53.0...v3.53.1) (2025-12-12)


### Bug Fixes

* blog img ([188ffbf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/188ffbfe59d5429aeb222e5415eab9853a115273))

# [3.53.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.52.0...v3.53.0) (2025-12-12)


### Features

* performance improvements ([e93b7d9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e93b7d93edf3b6029d12c4e22464d353e4f3e763))

# [3.52.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.51.2...v3.52.0) (2025-12-11)


### Features

* Bump Versions ([d9e68b1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d9e68b191bf6207ddbb96c853ee775178d250339))

## [3.51.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.51.1...v3.51.2) (2025-12-07)


### Bug Fixes

* prefetch links on interaction only ([c173091](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c173091fb52374f787bbf43a4dd5c84a92ce709e))

## [3.51.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.51.0...v3.51.1) (2025-12-07)


### Bug Fixes

* perf ([9d74af0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9d74af0d73ebafeff219af7f852c719aa2bc3dba))

# [3.51.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.50.1...v3.51.0) (2025-12-06)


### Features

* optimize ([4b0513e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4b0513e65ca04f477a705627c24ea9d873cec305))

## [3.50.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.50.0...v3.50.1) (2025-12-06)


### Bug Fixes

* html image size ([d5c5acf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d5c5acf39188d28fe6f61117d1cbf61f44b52976))

# [3.50.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.49.0...v3.50.0) (2025-12-06)


### Features

* transformImages ([86fe225](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/86fe225d04391882bc1a65c9c62c53f89ed8075b))

# [3.49.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.48.3...v3.49.0) (2025-12-05)


### Features

* image deafult avif ([99ac7b4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/99ac7b4f5e3de323d58a37721d6e07b67cd9b91f))

## [3.48.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.48.2...v3.48.3) (2025-12-05)


### Bug Fixes

* perf ([5caf860](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5caf8603fd03ba0b007f79b915cdb78261651ee6))

## [3.48.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.48.1...v3.48.2) (2025-12-05)


### Bug Fixes

* perf ([0665d52](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0665d52db6671e22d93cc285ef478b79776a914c))

## [3.48.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.48.0...v3.48.1) (2025-12-05)


### Bug Fixes

* performance ([657c527](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/657c52774fbb3a0c7e3486a6bf13724677e8b2da))

# [3.48.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.47.3...v3.48.0) (2025-12-05)


### Bug Fixes

* prerender ([c131502](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c131502d2f4b04d1647b71ddb43d03a6a0b084e5))


### Features

* optimizes ([79922d2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/79922d2ac98e3d051f58625303aae51fe4674bca))

## [3.47.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.47.2...v3.47.3) (2025-12-05)


### Bug Fixes

* ci ([4ad76bb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4ad76bbcb618cc9d376a91057e7675ea077fb401))

## [3.47.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.47.1...v3.47.2) (2025-12-05)


### Bug Fixes

* ci ([d017959](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d017959326f5aff361a935f59d2d0a3cce8c378f))

## [3.47.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.47.0...v3.47.1) (2025-12-05)


### Bug Fixes

* ci ([301584d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/301584ddf4dab827129925f9b72a7f064b4643cc))

# [3.47.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.46.2...v3.47.0) (2025-12-05)


### Features

* trying prerender ([2454e1c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2454e1c725806a99573912cb41ebdf604984342c))

## [3.46.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.46.1...v3.46.2) (2025-12-05)


### Bug Fixes

* ci ([bed2f17](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bed2f17ef01e6a8b0efab20dfeef4fa443f4847a))

## [3.46.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.46.0...v3.46.1) (2025-12-05)


### Bug Fixes

* ci ([8aa08b7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8aa08b7b0c7501a2b1846aeed278ae222b285f64))

# [3.46.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.45.1...v3.46.0) (2025-12-05)


### Features

* Bump Versions ([41901a9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/41901a9183f95d8ecf646588ef26eb8c7c540361))

## [3.45.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.45.0...v3.45.1) (2025-11-30)


### Bug Fixes

* vitals ([3c98659](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3c98659748fef39b39544db3662d31767e8dc6f9))

# [3.45.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.44.0...v3.45.0) (2025-11-29)


### Features

* Bump Versions ([8aa2217](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8aa2217b01b762729db6f5c56bafbb1387826fad))

# [3.44.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.43.0...v3.44.0) (2025-11-24)


### Bug Fixes

* revert vitest ([91b8c76](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/91b8c76cf6fbd1392e682c7cf60239a7f1084747))


### Features

* Bump Versions ([1739ae1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1739ae123dd6768f31d6410262ca47e303707899))

# [3.43.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.42.1...v3.43.0) (2025-11-20)


### Bug Fixes

* revert vitest ([7e7dfb9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7e7dfb9a141a3e9cc57ff553a5a2a2234fcc899f))


### Features

* Bump Versions, lint nuxt ui property ([80859df](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/80859df813c1bbe2bead7e879fd460ed79c0a933))
* pnpm-workspace.yaml ([c82c0f4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c82c0f4887f31f5f3b9825e0cdb3aa651590436d))

## [3.42.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.42.0...v3.42.1) (2025-11-11)


### Bug Fixes

* remove useless component ([186f882](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/186f88235b8873aa66780e74fc6634556002c829))

# [3.42.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.41.0...v3.42.0) (2025-11-08)


### Features

* refactor dynamic form, import from '#ui/types', remove vee validate ([b74d436](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b74d436e6f945ddfca412b635a1e409896e7dda8))

# [3.41.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.40.0...v3.41.0) (2025-11-07)


### Features

* icons optimize, forms nuxt ui (remove vee validate from login settings signup) ([60290ee](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/60290ee903183506ac542e1216a4ffc803a9f903))

# [3.40.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.39.0...v3.40.0) (2025-11-06)


### Features

* remove nuxt-security ([1d62a74](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1d62a74bd9ac63581e09ed0ffd883f859cdb8ba7))

# [3.39.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.38.2...v3.39.0) (2025-11-06)


### Bug Fixes

* Versions ([1556eb9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1556eb9318fbbd83235975737fd20f886e147cd8))


### Features

* Bump Versions ([38eb589](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/38eb5896ae8b0530c49bd35da537f060a432fe2b))

## [3.38.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.38.1...v3.38.2) (2025-11-02)


### Bug Fixes

* icons ([f639c9a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f639c9a26723a45d2aa78733d62e2337b4610a10))

## [3.38.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.38.0...v3.38.1) (2025-11-02)


### Bug Fixes

* httpCacheDuration ([edc78d7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/edc78d752a2fdd246f363eb7b15dd80a64e67dec))

# [3.38.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.37.0...v3.38.0) (2025-11-02)


### Features

* Bump Versions ([004a792](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/004a792a10c8d8c0c19961429129b10a914cf268))

# [3.37.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.36.1...v3.37.0) (2025-11-02)


### Bug Fixes

* revert vitest version ([05e75f5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/05e75f534e51f9db8bc7ebde8b1f3e19c6818a1a))


### Features

* Added `fetchpriority` ([dde994a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/dde994aaf2c52a8f694bdb883578feeacc848005))
* Bump Versions ([3167410](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3167410b872ca9ee005bca66669fb535a6adef61))

## [3.36.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.36.0...v3.36.1) (2025-10-31)


### Bug Fixes

* nuxt config ([bce298a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bce298a21bbb7899ed185239f1129dbc8aa2763b))

# [3.36.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.35.1...v3.36.0) (2025-10-31)


### Features

* config settings ([17aacd1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/17aacd136750f1e5373fa230a76182e5d59fa011))

## [3.35.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.35.0...v3.35.1) (2025-10-31)


### Bug Fixes

* nuxt config ([2adb56e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2adb56e26f1594ef0886e8ce2b173d27e653854b))

# [3.35.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.34.4...v3.35.0) (2025-10-31)


### Features

* swr for blog ([1e0bd68](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1e0bd6800c63dda0ad1d5a8f98e60300f3dd3cab))

## [3.34.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.34.3...v3.34.4) (2025-10-31)


### Bug Fixes

* cache homepage ([e44221d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e44221d7995b90cecd88ce2216cc54054a9b7a4f))

## [3.34.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.34.2...v3.34.3) (2025-10-31)


### Bug Fixes

* ogUrl ([0465992](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/04659928b0e27877b15c09917d291393d0067b0f))

## [3.34.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.34.1...v3.34.2) (2025-10-30)


### Bug Fixes

* redis ([91b0dd9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/91b0dd961c9238db512494b4fd50e0dcae9f1cd2))

## [3.34.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.34.0...v3.34.1) (2025-10-30)


### Bug Fixes

* revert media stream ([4500f39](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4500f39a38328543fbb76c2946faf4a67a0eedc4))

# [3.34.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.33.1...v3.34.0) (2025-10-30)


### Bug Fixes

* tests ([be4075a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/be4075a6f70fcc0309cec29dd499a5cacf42831a))


### Features

* performance optimizations ([98c1798](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/98c1798efede3ee712e7a6c7308e079122de7870))

## [3.33.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.33.0...v3.33.1) (2025-10-28)


### Bug Fixes

* UI improvements ([58dde37](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/58dde37b5ba70438e243057534687ffef09b8be8))

# [3.33.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.32.0...v3.33.0) (2025-10-28)


### Features

* Account index page implemented ([1132eb4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1132eb4eb108722cb1b187f8ffb2cfeaf6b94222))

# [3.32.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.31.1...v3.32.0) (2025-10-28)


### Bug Fixes

* tests ([eb8c1a1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/eb8c1a1672bb9ba8beb0b35527be16ebc9add861))


### Features

* Bump Versions ([cb87fe7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cb87fe7c97020e10fa19e6f8714ef0ddccb1649e))
* Bump Versions, remove useless tests ([9fb57b5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9fb57b59cb15c237141b4a70f470c55ba315c78b))
* Replace Lucide icons with Heroicons and remove Lucide ([53770ee](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/53770ee41a6537376ece83082fefe0d752bfca40))

## [3.31.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.31.0...v3.31.1) (2025-10-23)


### Bug Fixes

* Update image loading and static asset caching ([c56f449](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c56f4490b86621c2d9d9e1d178005308ddc1889b))

# [3.31.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.30.1...v3.31.0) (2025-10-20)


### Features

* Improve form UX and i18n for address, checkout, and contact ([9b265a0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9b265a0dd43f8747b0a56d2fca10b3b95cd6143b))

## [3.30.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.30.0...v3.30.1) (2025-10-20)


### Bug Fixes

* Optimize login/signup background image and update deps ([2e403f1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2e403f178b9fe6be5558545d81b9b9e7154ad051))

# [3.30.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.29.1...v3.30.0) (2025-10-19)


### Bug Fixes

* Add @vue/test-utils to devDependencies ([6937c43](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6937c4339741dd8ccae52888710fd5d590876ddf))


### Features

* Update dependencies and Nuxt link prefetch config ([7843efb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7843efba5f35e5942ab48a8694bd449f3abd9cf7))

## [3.29.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.29.0...v3.29.1) (2025-10-19)


### Bug Fixes

* Update image modal and carousel styles ([a68caad](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a68caada43c4ef80c9ff76644526e359117d40b0))

# [3.29.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.28.0...v3.29.0) (2025-10-19)


### Bug Fixes

* Show order status badge only when available ([3effd3c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3effd3c234c90291335f4a610e9d4e35996b312d))


### Features

* Add dynamic settings API and improve cart/checkout UX ([86f3746](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/86f37466ad255c79ae54695e37442d576710f458))

# [3.28.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.27.0...v3.28.0) (2025-10-19)


### Features

* Update UI elements and add cache headers ([997d67c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/997d67cd59c0052eab81adafe551140401a2999f))

# [3.27.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.26.0...v3.27.0) (2025-10-19)


### Features

* Add product image modal with zoom and improve image UX ([63aa60b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/63aa60b0cb8d78f9dbdf8b60d6d7f5a58ea8d7a1))

# [3.26.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.25.0...v3.26.0) (2025-10-19)


### Features

* Update UI styles and image quality across components ([b831195](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b831195681a6d5ee34de81fd8548dc072b299a0b))

# [3.25.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.24.0...v3.25.0) (2025-10-18)


### Features

* Encode image URLs for Unicode compatibility ([c288083](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c28808378f82fd0734962fde0b7ff29cdb57e54a))

# [3.24.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.23.0...v3.24.0) (2025-10-18)


### Bug Fixes

* Remove nuxt-skew-protection and related code ([ae27b71](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ae27b71a21d4be7fe2439d2923cd70af157fa0d6))
* Remove unused variables and debug output ([ab974fe](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ab974fe62d98cf7a177908364453514e086f8a7d))
* Replace SkewNotification with SkewNotificationMinimal ([8de366d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8de366dc28bd97d16d0552d15abb2b7989a5c1c6))


### Features

* Add nuxt-skew-protection for build update notifications ([0a626db](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0a626db68f5b9f581af585cd2977e62ff64ac19f))

# [3.23.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.22.5...v3.23.0) (2025-10-18)


### Features

* media-stream provider for custom URL generation ([49e8009](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/49e80095f678a73213f79f13d0ed09d09482e9a1))

## [3.22.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.22.4...v3.22.5) (2025-10-18)


### Bug Fixes

* revert to node 24, bump versions ([013bbb0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/013bbb0a44f67289a3322a6d129bc9dcba274b50))

## [3.22.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.22.3...v3.22.4) (2025-10-17)


### Bug Fixes

* testing and remove useless deps ([c57cb67](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c57cb67c7c5b519968908446e32d1ca5c6cb60a3))

## [3.22.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.22.2...v3.22.3) (2025-10-17)


### Bug Fixes

* remove node env from ci.yml ([aedb5d1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/aedb5d17bcb4499a49871e583753e74bca44a130))

## [3.22.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.22.1...v3.22.2) (2025-10-17)


### Bug Fixes

* remove platforms ([f52b4cc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f52b4cce4580f6bcb74bebf77644ca8693f34a03))

## [3.22.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.22.0...v3.22.1) (2025-10-17)


### Bug Fixes

* Dockerfile ([95f6f61](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/95f6f61af3c0e416dbae4182eb3fff60c9230c3b))

# [3.22.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.21.1...v3.22.0) (2025-10-17)


### Features

* ci use pnpm action ([92ec570](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/92ec570812f30677958ca4fe44e4c66aa7adf56c))

## [3.21.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.21.0...v3.21.1) (2025-10-17)


### Bug Fixes

* dockerfile ([ec80cad](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ec80cada7e37e5b6b68d1832d605fd30eb853582))

# [3.21.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.20.0...v3.21.0) (2025-10-17)


### Bug Fixes

* skip ci on release ([aca71fe](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/aca71fedfe1a5f41459565fab4dd0249e579d58d))


### Features

* Dockerfile improved ([7a88d97](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7a88d97f9b23c195bee1a363668d641ae7029756))

# [3.20.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.19.0...v3.20.0) (2025-10-17)


### Bug Fixes

* ci ([5412da8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5412da8624c4d0636e322f705428062843bb430e))
* ci ([17a2410](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/17a24100c6d8f6b832f57a6774d476d4c543d7eb))
* ci ([cd9387e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cd9387e5ea077583cd2ded31257d0ca5346cfd0d))
* ci ([8dc6566](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8dc6566bd2e6061c9059ffafb90ec6ae357b7959))
* ci ([de9f3df](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/de9f3df6219fab1ce9a94867a3b1632ee946c697))
* ci, added eslintignore ([cd4e5a3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cd4e5a302d67e6c6b5194997591dfc418caa18bc))
* ci, lint ([22db9ae](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/22db9ae0d7c7e5a35cf77b986c4650b2494ec9bd))


### Features

* Bump Versions, remove `.eslintignore` and remove nuxt prepare step from ci ([fd11202](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fd112020cbf3940bc093b9ccf88c6c4d538b5b57))
* bump versions, tests, optimizations and remove `buildFullUrl` method and usages ([aafae2a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/aafae2abfefc459d681223ab4f08f2a752507911))
* update github actions ci ([27fbfc5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/27fbfc554248ad430eca6be96532679d10840c18))

# [3.19.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.18.0...v3.19.0) (2025-10-16)


### Features

* More tests, bump versions, image default quality to 80 ([bd2564b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bd2564b40f12bd534f9ed9dc8c0b25a8b7ab23f5))

# [3.18.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.17.0...v3.18.0) (2025-10-15)


### Features

* tests ([8bf6508](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8bf650856fc51a571d154e2b97b26ca10c89ae35))

# [3.17.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.16.1...v3.17.0) (2025-10-15)


### Features

* added `defineRouteRules` to disable robots, bump versions. ([b5b2ef0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b5b2ef097b33c9308a49655e67fe284b888eb864))

## [3.16.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.16.0...v3.16.1) (2025-10-15)


### Bug Fixes

* og images png ([856da57](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/856da57eb4093de7f48e5c3ed45a3608eed4c244))

# [3.16.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.15.0...v3.16.0) (2025-10-15)


### Features

* UI/UX updates, Bump Versions ([16435ae](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/16435ae17d5410f1c3443211fd92395ec9b9edb8))

# [3.15.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.14.2...v3.15.0) (2025-10-14)


### Features

* UI/UX improvements, Bump Versions, Node 24.10.0 ([dea58e3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/dea58e3b2db66da74bcf7e4120cce0cf22607959))

## [3.14.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.14.1...v3.14.2) (2025-10-13)


### Bug Fixes

* simplify cart, remove session middleware, improve error page ([1de76d9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1de76d9062cbe8808ef56d72221923563368723c))

## [3.14.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.14.0...v3.14.1) (2025-10-13)


### Bug Fixes

* session password, remove server/error.ts, UI improvements ([184e64c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/184e64ce8b1d9e7d8c8fc61add7511415c9b7dc9))

# [3.14.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.13.2...v3.14.0) (2025-10-13)


### Features

* product card and add category/product sliders ([bdb2d43](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bdb2d43adecd663299df0755cc9e1c432f75728e))

## [3.13.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.13.1...v3.13.2) (2025-10-12)


### Bug Fixes

* Use getAllAuthAccessToken and conditionally set headers ([5d5d3b4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5d5d3b4e9446069feadf6675733ffe31a7a88ff2))

## [3.13.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.13.0...v3.13.1) (2025-10-11)


### Bug Fixes

* config to use environment variables ([2f5cd5a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2f5cd5af65095399e766832959e68cf8d5fa6ffb))

# [3.13.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.12.0...v3.13.0) (2025-10-10)


### Features

* Add search suggestions API and optimize chunk splitting ([9fa4f3c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9fa4f3c7a2811d59c13aed7785da9176f29d9c63))

# [3.12.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.11.0...v3.12.0) (2025-10-10)


### Features

* Redesign and enhance search page UI/UX ([109ee20](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/109ee208bbf06457a34080df722221d958e04c07))

# [3.11.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.10.1...v3.11.0) (2025-10-10)


### Features

* `language` to `languageCode` rename at API query, bump versions ([837bea4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/837bea4a8b9e19dd9706adfff64c3e63543d530f))
* Add responsive columns to DynamicForm and update OpenAPI schema ([9b250b7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9b250b73099d467c25bd75311505c373789af15e))
* New search UI to use modal and input components ([05e5850](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/05e58501f6d95d3ad25721c3cd32cc6e924c30c1))

## [3.10.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.10.0...v3.10.1) (2025-10-09)


### Bug Fixes

* anchor ([509d741](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/509d74191e0c6e8b7cfebe2f1b69674ea94e7641))

# [3.10.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.9.0...v3.10.0) (2025-10-08)


### Features

* Add user notification subscriptions management ([a294184](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a294184f80d0c59274a55ee8fd4944702b23a1ce))

# [3.9.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.8.0...v3.9.0) (2025-10-07)


### Features

* Refactor 2FA and account settings UI and i18n (el-GR) ([7871894](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7871894dd07da7f2f98ceb0b9672e0159d0044e7))

# [3.8.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.7.0...v3.8.0) (2025-10-02)


### Features

* Revamp account management UI and enhance 2FA flows ([94e59ab](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/94e59abf49d0ece83d8aaf2c2e00dc1f7cd554f0))

# [3.7.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.6.1...v3.7.0) (2025-10-01)


### Features

* password change form UI and validation ([0e96738](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0e967381cd6c3c30a3a6c3af9b3a7db7d626d8c8))

## [3.6.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.6.0...v3.6.1) (2025-10-01)


### Bug Fixes

* UI improvements ([f2f5dfc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f2f5dfcc510bca9a70b4dedd96dcc10f54aa98e0))

# [3.6.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.5.0...v3.6.0) (2025-09-30)


### Features

* Revamp Account auth settings UI and UX ([4c1b356](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4c1b356454f122c4eb7b20d5ed0b04b6f5410333))

# [3.5.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.4.0...v3.5.0) (2025-09-30)


### Features

* Add Stripe hosted checkout integration for orders ([ac25203](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ac252035d6a66c38623bcea6464c0d163a07fa06))

# [3.4.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.3.0...v3.4.0) (2025-09-29)


### Features

* Integrate Stripe payment flow in checkout ([051c3ce](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/051c3ce5910a9ee489810dddaf54da3054a3dd18))

# [3.3.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.2.0...v3.3.0) (2025-09-28)


### Features

* Revamp order and cart UI, improve i18n and logic ([a0d28b4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a0d28b49c444db6449f0f9f219efa79ede342518))

# [3.2.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.1.0...v3.2.0) (2025-09-27)


### Features

* user type to UserDetails and improve comments UX ([51f94d9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/51f94d92ed97db6eb8a069026ae3d30b995d241d))

# [3.1.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v3.0.0...v3.1.0) (2025-09-26)


### Bug Fixes

* Remove Coveralls step from CI workflow ([25d6726](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/25d67264a511c1d811e18ec3bf260529f3d1e3e1))


### Features

* Remove PWA support and related files ([294d24f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/294d24ffce56c25ce2eec5582ade074a71228a06))
* Split test and coverage scripts in package.json ([c94e53b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c94e53bc6f3543a65d3f6a8daaa8855977c6c8be))
* Switch to lazy data fetching and update Nuxt config ([b90f21e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b90f21e2617fae546a43baf69ad84284749be6d5))

# [3.0.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.30.0...v3.0.0) (2025-09-25)


### Bug Fixes

* Vue templates for improved readability ([0542206](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/054220626ce153fb6f41b4545441a603c6f87012))


### Features

* blog post list, and user avatar UX ([4ea2b2e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4ea2b2e50b78c3d1ed3e14bca2abd3960226dcee))
* Nuxt 4, Zod 4, remove hardcoded api types at `shared` and use `hey-api/openapi-ts`. ([d6fd3af](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d6fd3afeb7c17ff4337afe6aef32ae13b2f5318a))
* Progress ([0725fd1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0725fd177bb7aebf490d74adbd2b6126300357e0))
* UI/UX improvements and split i18n json files ([6a27386](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6a2738642b8d7686717b20f305f9119e23b8f81e))
* V3 ([1f3ee4f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1f3ee4f2ad73abad40ae1e0cca9d608f0487d4cc))


### BREAKING CHANGES

* - Nuxt version 4
- NuxtUI version 4
- Zod version 4

# [2.30.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.29.0...v2.30.0) (2025-06-07)


### Features

* Bump Versions ([97298db](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/97298db65ff691f9263106443019ff9149f7f7ef))

# [2.29.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.28.0...v2.29.0) (2025-05-31)


### Features

* UI updates, Cart refactor and Bump Versions ([ae27755](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ae2775511a3f617d5ea68aa95d3c751126d99266))

# [2.28.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.27.4...v2.28.0) (2025-05-22)


### Features

* Checkout progress, Bump versions and UI improvements ([2b2d609](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2b2d609df3d1324a58198c78e9b0fb78b5bc44df))

## [2.27.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.27.3...v2.27.4) (2025-05-17)


### Bug Fixes

* google analytics ([57e4587](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/57e458771940d5934ed998c5a56eecc193cd7050))

## [2.27.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.27.2...v2.27.3) (2025-05-17)


### Bug Fixes

* remove unsafe-inline, remove scriptOptions from google analytics ([fd68ac0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fd68ac061040015e5255806612a936c11426d413))

## [2.27.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.27.1...v2.27.2) (2025-05-17)


### Bug Fixes

* google analytics ([d444b01](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d444b0164cbdf181184f538fcfc9a5debf6154a8))

## [2.27.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.27.0...v2.27.1) (2025-05-17)


### Bug Fixes

* debugging script-src-attr ([7e5ad9c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7e5ad9c0662cab2d8a901c6a2292c4d1c1af2a91))

# [2.27.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.26.0...v2.27.0) (2025-05-17)


### Features

* Bump Versions, remove css and replace with tailwind and some components ([318e43e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/318e43ecc930abe6e9b7ce90e28efe95b4789812))

# [2.26.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.25.1...v2.26.0) (2025-05-16)


### Features

* Bump Versions, order refactor, type improvements, GenericModal and events folder drop, Dynamic form usage (order and cart still progressing) ([1c96390](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1c96390e6608d7199d8abc6906cd763f0cdcced8))

## [2.25.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.25.0...v2.25.1) (2025-05-14)


### Bug Fixes

* Add `googletagmanager` at `contentSecurityPolicy` ([cd078d9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cd078d973cdb3dafb7596b5be978adad28db6c5a))

# [2.25.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.24.0...v2.25.0) (2025-05-07)


### Features

* Bump Versions ([c14a459](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c14a459a760ffe825ee0696e0ac089c8d2425451))

# [2.24.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.23.0...v2.24.0) (2025-05-06)


### Features

* Bump Versions ([c3c1f53](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c3c1f53d94ce7d8aa5b35f879acf416de077fd73))

# [2.23.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.22.1...v2.23.0) (2025-05-05)


### Features

* Bump Versions ([ed2cfba](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ed2cfba485ac3d38c13ebe9668a6c9e76aeb2576))

## [2.22.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.22.0...v2.22.1) (2025-04-30)


### Bug Fixes

* add fetchpriority at main banner ([ca0e6ac](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ca0e6ac0db25c384070ac6abbab6025f358fce22))

# [2.22.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.21.0...v2.22.0) (2025-04-30)


### Features

* Bump Versions, UI updates ([316eb4c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/316eb4cb5371d5bc4f3390b90cc4f2d60d61124e))

# [2.21.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.20.0...v2.21.0) (2025-04-22)


### Bug Fixes

* tests ([5165daa](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5165daa127dcafb3eb2b0205f292bf9b4294b766))


### Features

* Bump Versions, Lint fixes and some tests ([9eea4fc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9eea4fc6d92ad7cfa5d542f0b929602d53c5baf9))
* coveralls ([49b3e68](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/49b3e687992ad0ddd8cc4ed0ca184df6c4403ef6))

# [2.20.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.19.0...v2.20.0) (2025-04-17)


### Features

* Bump Versions ([5fe03c9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5fe03c93186c7b5cfb13ee19092c99362651622b))

# [2.19.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.18.1...v2.19.0) (2025-04-16)


### Features

* Bump Versions, add indexNow key ([9f45982](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9f45982aa1e9d8e33747833865fdd636d3429f52))

## [2.18.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.18.0...v2.18.1) (2025-04-16)


### Bug Fixes

* update pnpm lock ([c7b12e5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c7b12e506a37b3416075addce13f44376d95e4b4))

# [2.18.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.17.0...v2.18.0) (2025-04-16)


### Features

* Bump Versions ([d6c14f0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d6c14f0d88ae6ffdf2676fe66b855b357a1e60d3))

# [2.17.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.16.1...v2.17.0) (2025-04-16)


### Features

* Bump Versions ([2014155](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/201415528bd5e9beb31b191ae3858c944cedb288))

## [2.16.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.16.0...v2.16.1) (2025-04-12)


### Bug Fixes

* lower unhead version ([c6f990b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c6f990be1c03d3e7f071e4e639d2732908f04d26))

# [2.16.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.15.0...v2.16.0) (2025-04-12)


### Features

* Remove expand functionality ([bc02233](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bc02233f6ddec25dc5d13ceb76903a2476351ad7))

# [2.15.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.14.0...v2.15.0) (2025-04-11)


### Features

* Bump Versions ([a9691c8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a9691c8329d13bef6dcb65bc7fad782e6897cb87))

# [2.14.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.13.1...v2.14.0) (2025-04-07)


### Bug Fixes

* remove unused var ([ddcb06a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ddcb06a903a4c7efc223075f055331897cefc60a))


### Features

* Remove useless components, revert blog post image, Bump Versions ([512707b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/512707b60958912a2143e9efa8fcf17ae1a6d7ad))

## [2.13.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.13.0...v2.13.1) (2025-04-06)


### Bug Fixes

* **form:** resolve hidden fields validation and type issues ([394b0f3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/394b0f3ac2890f87d1ee2dd29a38193a96d65b5e))

# [2.13.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.12.0...v2.13.0) (2025-04-06)


### Features

* **checkout:** add payment step with document type selection ([160af58](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/160af586847a0573a30d75558d0afe4bbeb3659d))

# [2.12.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.11.2...v2.12.0) (2025-04-06)


### Features

* **form:** integrate NuxtUI Stepper for multistep forms ([7c8b0b9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7c8b0b90f73be18dec6c7f0d19811fbcdd13b2aa))

## [2.11.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.11.1...v2.11.2) (2025-04-06)


### Bug Fixes

* **form:** resolve multistep form validation issues ([694e42b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/694e42b79bd1065b871a422a428346b84b557a7d))

## [2.11.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.11.0...v2.11.1) (2025-04-06)


### Bug Fixes

* update lock file ([e2d18de](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e2d18defff548bb24725161a012cf31fda23cdfa))

# [2.11.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.10.0...v2.11.0) (2025-04-06)


### Bug Fixes

* remove unused vars ([f6a7469](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f6a74690da695d49ca3d19640d82dc09b04457e1))


### Features

* **ui:** replace ClientOnlyFallback with USkeleton components ([5ff7e51](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5ff7e516d13ab7c17617ecf55f70b075bc3b36d6))

# [2.10.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.9.0...v2.10.0) (2025-04-06)


### Features

* **checkout:** modernize checkout sidebar UI with NuxtUI components ([5ac0045](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5ac0045c542be9398dea7f4e26a396864986e0b8))

# [2.9.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.8.0...v2.9.0) (2025-04-06)


### Features

* Bump Versions, UI update ([48dacdb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/48dacdb06745a084ab307510588a6b347908ec87))

# [2.8.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.7.0...v2.8.0) (2025-04-05)


### Features

* **checkout:** enhance form navigation and field management ([098edce](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/098edced2c4b58dfc52929b4f4788473b4394b87))

# [2.7.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.6.0...v2.7.0) (2025-04-05)


### Features

* **ui:** improve UI/UX across cart components ([bf5e538](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bf5e538e693b8cfe04b99570bfc29ee212ce852b))

# [2.6.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.5.0...v2.6.0) (2025-04-05)


### Features

* **ui:** update product interaction colors and button styles ([33cd04d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/33cd04d0850976293a62893d3cb63a461b174c72))

# [2.5.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.4.0...v2.5.0) (2025-04-05)


### Features

* **ui:** remove Lottie animations and enhance component layouts ([2a2c75a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2a2c75a90eb76c2ff3d1b4fa90be91a582e9b32e))

# [2.4.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.3.0...v2.4.0) (2025-04-05)


### Features

* **ui:** enhance like functionality and theme configuration ([9ddb41a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9ddb41a23b3d1fa22ac7d47a3b0bc61be6cd8d71))

# [2.3.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.2.0...v2.3.0) (2025-04-05)


### Features

* update dependencies and configuration ([f75ac00](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f75ac009730b8008638384c8e4e2484e67ec5175))

# [2.2.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.1.0...v2.2.0) (2025-04-01)


### Features

* Bump Versions ([1f83cdd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1f83cdd6cd4de4d9e194a48de189d76c75e06457))

# [2.1.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.0.1...v2.1.0) (2025-03-31)


### Features

* Bump Versions, remove experimentals, UI update ([111f683](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/111f6832b0c807889f2a5ca34306da2f80755f92))

## [2.0.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v2.0.0...v2.0.1) (2025-03-30)


### Bug Fixes

* article css, type improvements ([d7e60ed](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d7e60ed8be6bdb87ebf86b8b05545d5d9fac91fb))

# [2.0.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.270.0...v2.0.0) (2025-03-30)


### Performance Improvements

* Introduce NuxtUI v3 and Tailwind 4 ([c661776](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c6617769bd6f456841fa4da9e067910e590c3f95))


### BREAKING CHANGES

* Node.js version updated to 23.10.0

# [1.270.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.269.0...v1.270.0) (2025-03-15)


### Bug Fixes

* remove useless stuff ([8c87002](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8c87002b8cdc7277f0e60c5f6d4762ae377d9004))


### Features

* Bump Versions, UI updates ([b694f62](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b694f625b5401ccc12c95ac3585e825fa5f2c3c9))

# [1.269.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.268.0...v1.269.0) (2025-03-06)


### Features

* Bump Versions ([61a945f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/61a945fc650f9568aa7870487781e98b4e46cd84))

# [1.268.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.267.0...v1.268.0) (2025-02-22)


### Features

* Bump Versions, navbar main image html element computed. ([f4a5e3b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f4a5e3b6ee7db677c28fdc9681e3b5ba08930e1a))

# [1.267.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.266.0...v1.267.0) (2025-02-15)


### Features

* Bump Versions, plugin renames, `onAllAuthResponse` and `onAllAuthResponseError` refactor ([036c7c5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/036c7c52a18e7717ad2f2771625be3e330121885))

# [1.266.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.265.0...v1.266.0) (2025-02-14)


### Features

* remove health check api call, Bump Versions ([abebf8f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/abebf8f645137ec0de66b84577c7d148ef425e57))

# [1.265.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.264.0...v1.265.0) (2025-02-12)


### Features

* Bump Versions ([c68aa93](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c68aa937bf4c568a96bb34a35114b3cfac1371d5))

# [1.264.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.263.0...v1.264.0) (2025-02-11)


### Features

* Bump Versions ([4d60efd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4d60efd089095e3921840610a85d354e60746f62))
* Bump Versions ([2e1e842](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2e1e842775aaff0c0028ee63885f7b2f4acff3ea))

# [1.263.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.262.1...v1.263.0) (2025-01-24)


### Features

* Bump Versions ([7dd7f23](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7dd7f23331769ac7576a721dfb6d83a1ee92911e))

## [1.262.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.262.0...v1.262.1) (2025-01-21)


### Bug Fixes

* lint ([8f8113a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8f8113a3e86852966c121116a470e7eb3b0e2117))

# [1.262.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.261.0...v1.262.0) (2025-01-21)


### Features

* Bump Versions ([039ccf0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/039ccf0fc7c8fdf7a3ad18de4c79128ec6c0a6e4))

# [1.261.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.260.0...v1.261.0) (2025-01-13)


### Features

* Bump Versions ([c813625](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c813625729bf4a2a730ffd373d28d3266a92ab7f))

# [1.260.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.259.0...v1.260.0) (2025-01-07)


### Features

* Bump Versions ([6ad3323](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6ad3323bf02975720c8107198eb66cbf61199391))

# [1.259.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.258.0...v1.259.0) (2025-01-07)


### Features

* Bump Versions ([98b927c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/98b927c507177685e32b33a090d7a612232b75ef))

# [1.258.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.257.0...v1.258.0) (2025-01-07)


### Features

* Bump Versions add pnpm ([67f9e49](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/67f9e49a23b10bbd2579a466f6be212f2f31e50c))

# [1.257.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.256.0...v1.257.0) (2024-12-28)


### Features

* Bump Versions ([0a7a523](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0a7a523efbbccef8277573d9542644c2298f67eb))

# [1.256.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.255.0...v1.256.0) (2024-12-25)


### Features

* Bump Versions ([3cf0fa8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3cf0fa802541498a0841a1769bbaa28b9b604d56))

# [1.255.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.254.0...v1.255.0) (2024-12-21)


### Features

* Bump Versions, async navigation ([5b45a4c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5b45a4c8f8f6b3677666127b981a51211e829ad5))

# [1.254.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.253.0...v1.254.0) (2024-12-15)


### Features

* Improve logging and Bump Versions ([48f7896](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/48f78968932665fa4a3c1821c1f4e0b51fc593dc))

# [1.253.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.252.0...v1.253.0) (2024-12-10)


### Features

* add breadcrumb ([7868e08](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7868e0887172f8916cd9300c4e06577b785411c9))

# [1.252.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.251.1...v1.252.0) (2024-12-10)


### Features

* Add breadcrumbs, state name consistency and Bump Versions ([a35da29](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a35da295a6eff08d4a64689ff40f6824f1fe849f))

## [1.251.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.251.0...v1.251.1) (2024-12-08)


### Bug Fixes

* rollupOptions ([ab5127e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ab5127ec5d6f4526ef9f7face6a36f2fdafc047f))

# [1.251.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.250.1...v1.251.0) (2024-12-08)


### Bug Fixes

* node version ([d45dfb8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d45dfb8206aab84e881f5c851b4b7bb56f01b1b5))
* remove qodana ([b4ff132](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b4ff1327eb04a5b789d83590766ff9f0b10a75b7))
* rollup-linux-x64-gnu ([c4e9832](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c4e98324788817ae14518296b1cdfded0819d880))
* vite version downgrade ([e103ab5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e103ab5f994dffe810848cb2c90752f578ed4910))


### Features

* Remove Translator ([4712ac0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4712ac0e1de12784daafc2fcf665b5a84d6e9dfc))

## [1.250.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.250.0...v1.250.1) (2024-12-07)


### Bug Fixes

* remove useless components, Bump Versions ([8d377bf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8d377bf6aa1b852bc75ddb72ba395b4434ff57c9))

# [1.250.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.249.0...v1.250.0) (2024-12-06)


### Features

* Bump Versions, BlogCategoriesSlider show all button ([0974354](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0974354a980b3d5a776f916358f0336302b3b937))

# [1.249.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.248.1...v1.249.0) (2024-12-04)


### Features

* UI updates, bump pinia ([7684a79](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7684a79761be11f770315a408b30a9d602421904))

## [1.248.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.248.0...v1.248.1) (2024-12-04)


### Bug Fixes

* Update icons ([6995c91](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6995c91388471203f7339d4a06a83e4f192f66f6))

# [1.248.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.247.0...v1.248.0) (2024-12-04)


### Features

* Bump Versions ([9c743c8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9c743c897a4968326ea4d4ccf53cc7fc74101cf5))

# [1.247.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.246.3...v1.247.0) (2024-12-02)


### Features

* Bump Versions ([6ef7c28](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6ef7c28d3656fafefddff2f476cd2f81cdbce506))

## [1.246.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.246.2...v1.246.3) (2024-12-01)


### Bug Fixes

* blog categories image ([972d24f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/972d24f2b5665288a307662f9160a2ee3869de47))

## [1.246.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.246.1...v1.246.2) (2024-12-01)


### Bug Fixes

* blog categories image height ([68ff272](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/68ff27244cb301848c2cc424687e1e05e6bcc911))

## [1.246.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.246.0...v1.246.1) (2024-12-01)


### Bug Fixes

* tailwind style ([3d4ae55](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3d4ae5549f33b8a19e7f3166a3a9e48b7fac4082))

# [1.246.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.245.0...v1.246.0) (2024-12-01)


### Features

* search and UI improvements ([1535c55](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1535c55064cded945ceed133890cae6b3ea75558))

# [1.245.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.244.1...v1.245.0) (2024-12-01)


### Features

* Add breadcrumbs and UI updates ([f448daf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f448daf4f0403bb89e453d4be1a128d71f68b0e3))

## [1.244.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.244.0...v1.244.1) (2024-11-30)


### Bug Fixes

* preview mode ([2ee3bc7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2ee3bc71ee13ce8ddb8a53077dd94969050bd9e4))

# [1.244.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.243.0...v1.244.0) (2024-11-30)


### Features

* UI/UX update ([6e77f9c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6e77f9c5a547ccb6a2544971abdcefeb07e23ce4))

# [1.243.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.242.0...v1.243.0) (2024-11-30)


### Features

* UI and SEO improvements, Bump Versions ([fcb08e4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fcb08e48bc10245ff35bf8c9f569b1e816e7b378))

# [1.242.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.241.0...v1.242.0) (2024-11-27)


### Features

* cache some API endpoints ([80d3cc7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/80d3cc747176ddc33c5aadf4b2becf9375ef3ab0))

# [1.241.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.240.7...v1.241.0) (2024-11-27)


### Features

* Bump Versions ([5437194](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/54371945f6734e9bb31950dcad2464e5a4cab263))

## [1.240.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.240.6...v1.240.7) (2024-11-27)


### Bug Fixes

* `default-src` remove from `contentSecurityPolicy` ([cfea0a4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cfea0a441839e73571d07354e2653f750a96c546))

## [1.240.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.240.5...v1.240.6) (2024-11-27)


### Bug Fixes

* computed values in useFetch and useAsyncData ([667667f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/667667f58874d5ab1434e3ffe9b498ded6e5939d))

## [1.240.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.240.4...v1.240.5) (2024-11-26)


### Bug Fixes

* add request headers ([f4995cd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f4995cdb19fa81ca8d8222870bbe1e8e042b891b))

## [1.240.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.240.3...v1.240.4) (2024-11-26)


### Bug Fixes

* createCachedFetcher usage ([350bf12](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/350bf12e8b7dcf0de526cdadd867c72f87682b76))

## [1.240.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.240.2...v1.240.3) (2024-11-26)


### Bug Fixes

* include apiBaseUrl in public config ([aa84102](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/aa84102a6f86f10cfba5d060e7dedab02168e64e))

## [1.240.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.240.1...v1.240.2) (2024-11-26)


### Bug Fixes

* media stream config ([c23430c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c23430ca83cfc24a2580fd9236ab8b1d6b68e99e))

## [1.240.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.240.0...v1.240.1) (2024-11-26)


### Bug Fixes

* media stream path not in public ([9603337](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9603337173b0f9927f5ba28b874eeb22563ec860))

# [1.240.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.239.0...v1.240.0) (2024-11-26)


### Features

* Bump Versions and remove `public` config usage from server ([c461e6b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c461e6b033125ea56b09ac1328d06f650a4d44d3))

# [1.239.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.238.1...v1.239.0) (2024-11-25)


### Features

* Bump Versions, icon serverBundle fix ([ee6c969](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ee6c969656a4e1ab97fdc04316e75584faffd993))

## [1.238.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.238.0...v1.238.1) (2024-11-25)


### Bug Fixes

* nuxt config ([ae7b415](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ae7b415284d7b89335b87268dfa14b7ccbb73011))

# [1.238.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.237.0...v1.238.0) (2024-11-25)


### Features

* Bump Versions ([346aae2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/346aae21f8dbecb3e709e9a7c7b0db4c8d5b99d7))

# [1.237.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.236.0...v1.237.0) (2024-11-24)


### Features

* Bump Versions ([48cbc47](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/48cbc4756a3de6d03d0ad766b00547b9bdf9ec69))

# [1.236.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.235.0...v1.236.0) (2024-11-23)


### Bug Fixes

* package lock ([27e36dd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/27e36dd632d2028297f51d49b853602cccc483b1))


### Features

* Bump Versions and improve icons ([94f12e8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/94f12e845bfe327597b46989479d828ccb06131b))

# [1.235.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.234.1...v1.235.0) (2024-11-23)


### Features

* websocket plugin, use `ImgWithFallback`, health check endpoint and usage, typing improvements, cache improvements, new `app.ts` store, remove `server\plugins\cache.ts` , remove `app\plugins\cache.server.ts` ([c48a46c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c48a46ccb6f033eff41a4bf1831108cb1761e915))

## [1.234.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.234.0...v1.234.1) (2024-11-23)


### Bug Fixes

* ogUrl ([399999e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/399999e0947b546e7245bbc5dcb68bf0e3873727))

# [1.234.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.233.1...v1.234.0) (2024-11-22)


### Features

* Bump Versions and improvements ([35472fd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/35472fdbe19fffbeafc895119443d3e292d3c56b))

## [1.233.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.233.0...v1.233.1) (2024-11-22)


### Bug Fixes

* dockerfile ([e1e101f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e1e101fd034f4dbef762818f07781952d12acb10))

# [1.233.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.232.0...v1.233.0) (2024-11-22)


### Features

* Remove useless env vars and cleanup nuxt.config.ts ([65b7919](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/65b7919bdf531b4cc06b830a17feaf97a4e6fcee))

# [1.232.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.231.1...v1.232.0) (2024-11-21)


### Features

* Bump Versions, remove old dockerfile ([e97f505](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e97f50538a191435db93072ad826935d9adaf4a3))

## [1.231.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.231.0...v1.231.1) (2024-11-21)


### Bug Fixes

* env vars in `Dockerfile` temporary until find a solution ([0b646f3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0b646f38623882c7684ea9f8a79c86a02ced5734))

# [1.231.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.230.7...v1.231.0) (2024-11-21)


### Features

* split deps ([8cb6c81](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8cb6c816edd74128ac7ae2bc7558f9a3469353a3))

## [1.230.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.230.6...v1.230.7) (2024-11-21)


### Bug Fixes

* fix ([1651e40](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1651e40dfc9367166113741969de434bae5d3d62))

## [1.230.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.230.5...v1.230.6) (2024-11-21)


### Bug Fixes

* dockerfile ([c31999d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c31999d3cf5a8975e4bc1eeb91933b8cf7266efc))

## [1.230.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.230.4...v1.230.5) (2024-11-21)


### Bug Fixes

* docker ci ([c092d53](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c092d53f022339fbbcbb98e79eeb27c64432ced4))

## [1.230.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.230.3...v1.230.4) (2024-11-21)


### Bug Fixes

* dockerfile ([75e5dea](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/75e5dea74ce886afd79ea25e2ccd489076e6014e))

## [1.230.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.230.2...v1.230.3) (2024-11-21)


### Bug Fixes

* docker ([2f61c87](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2f61c872fac25b3c92a14bb1e604057b0e8cd46b))

## [1.230.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.230.1...v1.230.2) (2024-11-21)


### Bug Fixes

* deps ([5b5ccab](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5b5ccab6c0d35c537c971c91a298b85bde6faa94))

## [1.230.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.230.0...v1.230.1) (2024-11-21)


### Bug Fixes

* deps ([bc82fec](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bc82fec77510d13b4a6cb280f474a7519aa4c860))

# [1.230.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.229.3...v1.230.0) (2024-11-21)


### Features

* Bump Versions and optimize `Dockerfile` ([c85ade3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c85ade3cfec9d8021df7afd305c220b4efcddfe8))

## [1.229.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.229.2...v1.229.3) (2024-11-20)


### Bug Fixes

* useHead usage ([5e480e1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5e480e115205232b68bb025da7b79fe3cce4e4c9))

## [1.229.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.229.1...v1.229.2) (2024-11-20)


### Bug Fixes

* replace `useHydratedHead` with `useHead` ([0c9bb6e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0c9bb6eb6a83222b43276aeec86216c3b147d34c))

## [1.229.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.229.0...v1.229.1) (2024-11-20)


### Bug Fixes

* **seo:** Add default title ([56147a1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/56147a1fbee6eddbffbc13dbe807f5b6c480a751))

# [1.229.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.228.1...v1.229.0) (2024-11-19)


### Features

* Bump Versions and lint fixes ([062aabb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/062aabb5e7794d9a1741f8cfd5a3d253f04ee78a))

## [1.228.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.228.0...v1.228.1) (2024-11-17)


### Bug Fixes

* increase cookies z-index ([16f7ca1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/16f7ca168234fb39aee565d915b83027ff116d57))

# [1.228.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.227.2...v1.228.0) (2024-11-17)


### Features

* new UI in login and register pages and tailwind lint fix ([59316d8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/59316d8ec11faf2a432a34f92fbee92ef7187f0f))

## [1.227.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.227.1...v1.227.2) (2024-11-17)


### Bug Fixes

* env vars (this should be resolved) ([59c139c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/59c139c0f224c4572e8bd428fea8559b7db743fd))

## [1.227.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.227.0...v1.227.1) (2024-11-17)


### Bug Fixes

* SEO ([175369f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/175369f4bc45a7d4cd4f287d91f95afdebdd802c))

# [1.227.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.226.0...v1.227.0) (2024-11-17)


### Features

* **rss:** Update feed `image_url` ([d68cb09](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d68cb09a405c6619f7926342394ffaae8ef6a044))

# [1.226.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.225.0...v1.226.0) (2024-11-17)


### Features

* SEO improvements ([cda9e97](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cda9e97971b9f52cfd11ea2c9a67222731e5f309))

# [1.225.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.224.3...v1.225.0) (2024-11-16)


### Features

* add domain verify id meta ([666e45a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/666e45a7b42bd2b1aa29b7f342b75a4704720e66))

## [1.224.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.224.2...v1.224.3) (2024-11-16)


### Bug Fixes

* **rss:** image ([1def252](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1def25203d08d458b70a15a4ba24a8770154e8d6))

## [1.224.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.224.1...v1.224.2) (2024-11-16)


### Bug Fixes

* **rss:** update 'Content-Type' header UTF-8 ([c7dc2f1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c7dc2f1bce83ac2cd7ef016786524f7d338522b1))

## [1.224.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.224.0...v1.224.1) (2024-11-16)


### Bug Fixes

* remove prerender rss ([e03a335](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e03a335ac916d877e00238053715cb65d3822c83))

# [1.224.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.223.1...v1.224.0) (2024-11-16)


### Features

* blog rss, `createCachedFetcher` util, `entity` util moved to `shared` folder ([2679996](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/26799962e1b056d147ecf3f49efe4bb3544f8474))

## [1.223.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.223.0...v1.223.1) (2024-11-16)


### Bug Fixes

* change logo banner ([f24eccd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f24eccd09ad565a4d9168c81b39bbd6e62448d5f))

# [1.223.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.222.3...v1.223.0) (2024-11-16)


### Features

* redirect `/index` path to home ([18ee41d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/18ee41d9adad843bc360e39a1d4a69fd22986855))

## [1.222.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.222.2...v1.222.3) (2024-11-16)


### Bug Fixes

* og image ([311d386](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/311d386f7cda6ff8385193f6d7178cdd4d9fc484))

## [1.222.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.222.1...v1.222.2) (2024-11-16)


### Bug Fixes

* **middleware:** redirect ([24393a7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/24393a7ebdb6bf506f8859d130d7af3552f377cd))

## [1.222.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.222.0...v1.222.1) (2024-11-16)


### Bug Fixes

* pwa icons and lang ([910effc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/910effc1517c5a2e68793aebd96223dc3d93c9f1))

# [1.222.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.221.1...v1.222.0) (2024-11-16)


### Features

* **middleware:** redirect www host requrests to non www ([e34c4a4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e34c4a409e7b757cfc6075c94ac94764731d8696))

## [1.221.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.221.0...v1.221.1) (2024-11-16)


### Bug Fixes

* hide article published date ([eafda2f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/eafda2f227770092427c0f589cc710821d83d32c))

# [1.221.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.220.0...v1.221.0) (2024-11-16)


### Features

* SEO updates ([c6e72ec](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c6e72ec5a9f3535104add8a5b74306fc7b6d14ce))

# [1.220.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.219.1...v1.220.0) (2024-11-16)


### Features

* SEO updates ([9d16c40](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9d16c40ab0d40ea27c9a6238e898df119b5a2db5))

## [1.219.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.219.0...v1.219.1) (2024-11-16)


### Bug Fixes

* new logo and session table UI improved ([64d3abd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/64d3abd258fb37a40f4ebb95f54d3030cbf648b1))

# [1.219.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.218.0...v1.219.0) (2024-11-06)


### Features

* Bump Versions ([b11d900](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b11d900a81e9880ab1a53dc2d5852dc4ae926a37))

# [1.218.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.217.0...v1.218.0) (2024-11-04)


### Features

* Bump Versions ([9415574](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/94155746a9c3fb177c10dcc6051bb483b0371b4c))

# [1.217.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.216.0...v1.217.0) (2024-11-03)


### Features

* Bump Versions ([fb8ead6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fb8ead64fee3fb15028110d49ae95c84581b3900))

# [1.216.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.215.0...v1.216.0) (2024-11-02)


### Features

* Bump Versions ([daf5129](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/daf5129c76fddb12b24c0ddb06c9ef0636bb2877))

# [1.215.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.214.0...v1.215.0) (2024-11-02)


### Features

* Bump Versions ([b122199](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b1221996019cdc05b9d131f195ad42dc104c5dc8))

# [1.214.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.213.0...v1.214.0) (2024-11-01)


### Features

* Bump Versions ([8bef5a7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8bef5a705d20c9e4e410645a53a875eb5ed7733d))

# [1.213.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.212.0...v1.213.0) (2024-10-31)


### Features

* Bump Versions ([915ee55](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/915ee5547575d3dcf346c46a98e634cf557ab7c2))

# [1.212.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.211.0...v1.212.0) (2024-10-30)


### Features

* Improve UX ([152252f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/152252f32303c613dbad8ee735fff764fd2556a0))

# [1.211.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.210.0...v1.211.0) (2024-10-30)


### Features

* Improve UX ([0c2a4ca](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0c2a4cade435df22f1bbf0293fe72bb50b8f6ce8))

# [1.210.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.209.2...v1.210.0) (2024-10-30)


### Features

* typehint improvements ([f981793](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f98179323a6552062d515f36c47d9268173a2e04))

## [1.209.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.209.1...v1.209.2) (2024-10-30)


### Performance Improvements

* revert zod import commit [#2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/2) ([645b724](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/645b7244c4fef641d4b459e36eb577bee0d6b0f6))

## [1.209.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.209.0...v1.209.1) (2024-10-30)


### Performance Improvements

* revert zod import commit [#1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/issues/1) ([d9933af](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d9933afcc8b29ce763a10425dbc9484ad69b5554))

# [1.209.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.208.1...v1.209.0) (2024-10-29)


### Features

* Bump Versions ([786f059](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/786f059dbc21a50a2c9c8658f4c8ab603a8a118e))

## [1.208.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.208.0...v1.208.1) (2024-10-28)


### Bug Fixes

* revert uuid to v10 until fixed ([22e8564](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/22e856488ea72002df3a15aef178d371c30ffdaa))

# [1.208.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.207.0...v1.208.0) (2024-10-28)


### Features

* Bump Versions ([ba1d1e1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ba1d1e1c5163e48a7467f56b2168818997fac574))

# [1.207.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.206.1...v1.207.0) (2024-10-26)


### Features

* Add published date in blog post page ([3a26f0c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3a26f0c614feb4adaed7a3f841e2ec8b2bb2f8d6))

## [1.206.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.206.0...v1.206.1) (2024-10-26)


### Bug Fixes

* Improve image dimensions ([86982d4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/86982d4b79388ec073371b01bc930416370df59b))

# [1.206.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.205.0...v1.206.0) (2024-10-26)


### Features

* Improve style of related blog posts ([4606b9b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4606b9b0fc104ee2bb053cee4d11d0607be8b529))

# [1.205.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.204.0...v1.205.0) (2024-10-26)


### Features

* Bump Versions and improve related blog posts ui ([cbd8843](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cbd8843397ad45060d5f71e5cc970efaa1eaec34))

# [1.204.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.203.0...v1.204.0) (2024-10-25)


### Features

* related blog posts ([2d9250c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2d9250c61ab7b765ebd8997e6e0fffcb2e2414f7))

# [1.203.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.202.0...v1.203.0) (2024-10-25)


### Features

* Authentication improved ([0495780](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0495780b67f54cfb03d31e81c5a825b87f9d98e5))

# [1.202.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.201.0...v1.202.0) (2024-10-25)


### Bug Fixes

* lint ([4330c64](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4330c647a13115da2da829f98081c8ca9c4a0448))
* lint and package-lock ([5cde9eb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5cde9eb8fec9d58bf9f8336cf9a7c8c820d87590))


### Features

* Introduce observer for better scrolling behavior ([9b79671](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9b7967166426a4dff8923809d753a3bc6c222ff5))

# [1.201.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.200.0...v1.201.0) (2024-10-24)


### Features

* Bump Versions ([c69cf33](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c69cf333e442a7cbd7491e845368a1599a2b2b26))

# [1.200.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.199.0...v1.200.0) (2024-10-22)


### Features

* Bump Versions ([3f715b1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3f715b13802163de45cd24d0a34ce4a4ed38b9c1))

# [1.199.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.198.0...v1.199.0) (2024-10-18)


### Features

* Bump Versions and lint fixes ([b367234](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b367234aa1d72eb4b8857d6b29800fc6435e4da0))

# [1.198.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.197.0...v1.198.0) (2024-10-17)


### Features

* Bump Versions and lint fixes ([f360643](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f36064368d37d808a0d7a70456e724e88a30127a))

# [1.197.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.196.0...v1.197.0) (2024-10-16)


### Features

* Bump Versions ([d05956b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d05956b24c6b18b412bd4d87db82ccd5c465c03a))

# [1.196.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.195.1...v1.196.0) (2024-10-14)


### Features

* Bump Versions ([c72a459](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c72a459529e0f34d799558f8deb1684a21d2c5cd))

## [1.195.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.195.0...v1.195.1) (2024-10-11)


### Bug Fixes

* missing import ([6b5f8ed](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6b5f8ed71e936b822b069a5e272e34b6ae67240b))

# [1.195.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.194.2...v1.195.0) (2024-10-11)


### Features

* Bump Versions and tree shake zod (types) ([3845c4c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3845c4ccc93322a7441d1c6c7ddb2dda9ebb6f7f))

## [1.194.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.194.1...v1.194.2) (2024-10-10)


### Bug Fixes

* type fixes ([0ffa188](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0ffa18812b49b8fb5c2b6fa479fde56341ca57f1))

## [1.194.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.194.0...v1.194.1) (2024-10-10)


### Bug Fixes

* package-lock ([29e2917](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/29e29177b2ff52e0088c8e68f6de77f0ea355930))

# [1.194.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.193.0...v1.194.0) (2024-10-10)


### Features

* Bump Versions and tree shake zod (components, pages, server) ([f29ac2a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f29ac2a112f5703041e3a427f63b2339c3fd5bb3))

# [1.193.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.192.0...v1.193.0) (2024-10-04)


### Features

* Bump Versions and build manifest hook ([208e598](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/208e598199d968dfe67afa29ceeed4503a2adad6))

# [1.192.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.191.0...v1.192.0) (2024-10-03)


### Features

* Bump Versions ([2d1fa96](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2d1fa96bae7866085fdf10c93bca9c96bf2e3cc9))
* Bump Versions and type fixes ([53438a1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/53438a118a58be654603b72a65571aeed923f53b))

# [1.191.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.190.0...v1.191.0) (2024-10-01)


### Features

* Bump Versions ([20c2e7d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/20c2e7d9577936830a4e4447c28525c2e1d43fa1))

# [1.190.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.189.0...v1.190.0) (2024-09-28)


### Features

* clean package-lock, bump `c12`  and `imgLoading ` at BlogPostsList.vue ([0010242](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0010242b19a98c192cf23020a382059c0b816aba))

# [1.189.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.188.0...v1.189.0) (2024-09-28)


### Features

* Bump Versions and improve v-calendar usage ([d5a9637](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d5a96370fcf26ab1545ac434bf8614c78832a44b))

# [1.188.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.187.1...v1.188.0) (2024-09-27)


### Bug Fixes

* clear package-lock ([f3a9c83](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f3a9c83b0fa11c48dc5e46be1ab8cd4c2f484552))


### Features

* Add Lazy to components ([17cf607](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/17cf60763050e9a0d899f4db41f31da57b9da2ea))
* Bump Versions ([1cdd806](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1cdd8062ecd5c086e01619cfe44279954283f577))

## [1.187.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.187.0...v1.187.1) (2024-09-27)


### Bug Fixes

* lazy load some components and remove some `experimental` from config ([60502bd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/60502bd169aefb02470798d98fd3871415a07c2c))

# [1.187.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.186.0...v1.187.0) (2024-09-27)


### Features

* sitemap exclude and robots disallow pages ([f169b5c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f169b5ccebee3d9291eb13d0393444036210856e))

# [1.186.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.185.6...v1.186.0) (2024-09-27)


### Features

* Bump Versions minor UI updates ([f7ea26b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f7ea26b6d6efbdc9a9689ebc1831f278984e43c9))

## [1.185.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.185.5...v1.185.6) (2024-09-26)


### Bug Fixes

* security 'script-src-attr' add nonce-{{nonce}} ([a3cb7eb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a3cb7ebf09e3497bbebc1b8c7b223c792c8741f9))

## [1.185.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.185.4...v1.185.5) (2024-09-26)


### Bug Fixes

* security ([546d82a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/546d82a28bfa4c7168d1f64086b2278cc18fdb51))

## [1.185.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.185.3...v1.185.4) (2024-09-26)


### Bug Fixes

* security ([5c70ee0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5c70ee0f61e07d5facb26c902d7ecb9d9172038f))

## [1.185.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.185.2...v1.185.3) (2024-09-26)


### Bug Fixes

* security ([3aba58f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3aba58fa63520b3f95011d6d92b0365cbe522fbf))

## [1.185.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.185.1...v1.185.2) (2024-09-26)


### Bug Fixes

* `style-src` and `script-src-elem` ([1ece26a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1ece26a62c187d446835dc4bd235a5267ee2b2ee))

## [1.185.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.185.0...v1.185.1) (2024-09-26)


### Bug Fixes

* security ([aa4d579](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/aa4d579fe7113e7f9f37a88ab2b4bf27e28d496b))

# [1.185.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.184.6...v1.185.0) (2024-09-26)


### Features

* Bump Versions, security update ([d060f38](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d060f389850796e53d2fea1ab1452cc5d575f506))

## [1.184.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.184.5...v1.184.6) (2024-09-25)


### Bug Fixes

* security ([4184d7d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4184d7d8820f9e83ac645770def849847201ae50))

## [1.184.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.184.4...v1.184.5) (2024-09-25)


### Bug Fixes

* security ([39082eb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/39082ebfbb6dd6e375307c8a3879e6767077960c))

## [1.184.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.184.3...v1.184.4) (2024-09-25)


### Bug Fixes

* allow youtube ([c44f9ec](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c44f9ec017107fa02b3e1ab1643068cb8db9fe7c))

## [1.184.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.184.2...v1.184.3) (2024-09-25)


### Bug Fixes

* include NUXT_PUBLIC_STATIC_ORIGIN  in security ([64da6b5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/64da6b5cc8743f50b5738619291769ab6b709a54))

## [1.184.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.184.1...v1.184.2) (2024-09-25)


### Bug Fixes

* contentSecurityPolicy remove strict-dynamic and Bump Versions ([6f02add](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6f02addd4278927aeee9cf4bfd25f4cf50e9b0c9))

## [1.184.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.184.0...v1.184.1) (2024-09-24)


### Bug Fixes

* type fixes ([b1a5ca0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b1a5ca068d760847643a2cb12ef3535d47f3eedd))

# [1.184.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.183.0...v1.184.0) (2024-09-24)


### Features

* Bump Versions, include `User-Agent` and `X-Forwarded-For` in all auth API requests, Added nuxt-security and console logs removed ([8a8458b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8a8458bd8cdf955569dbd8ba6163c0317365e2fe))

# [1.183.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.182.0...v1.183.0) (2024-09-23)


### Features

* Bump Versions ([753808d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/753808d56846df48bea8ef592d834f488952edfb))

# [1.182.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.181.0...v1.182.0) (2024-09-22)


### Features

* Added support for signup using a passkey ([a50cc54](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a50cc544fc55ce67112637ed4ff70311fe4a9e65))

# [1.181.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.180.0...v1.181.0) (2024-09-22)


### Features

* split setup and auth plugins, UI and store improvements and Bump Versions ([60688b0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/60688b090e9f9b4d8b82d30c41e95d0af6368d0c))

# [1.180.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.179.2...v1.180.0) (2024-09-22)


### Features

* Sitemap for blog posts and categories, setups moved from `app.vue` to plugin and Bump Versions ([7c25319](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7c253198c7692ccd79d183a387c61639b4c51c9a))

## [1.179.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.179.1...v1.179.2) (2024-09-20)


### Bug Fixes

* lint fix ([e711746](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e7117468a4efa49496af2893bf3bcbdf027906f2))

## [1.179.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.179.0...v1.179.1) (2024-09-20)


### Bug Fixes

* UI update ([5f084f4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5f084f4d9835ff579b21096c6638d4543c52e9ec))

# [1.179.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.178.0...v1.179.0) (2024-09-20)


### Features

* split types, improve auth plugin and Bump Versions ([6a5af50](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6a5af507c54ac820d6ee669bd4c0d9f5edfa9049))

# [1.178.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.177.0...v1.178.0) (2024-09-20)


### Features

* Bump Versions ([12c3859](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/12c38599ddc85c48902e2ffa4d5ff30bb99d0110))

# [1.177.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.176.0...v1.177.0) (2024-09-20)


### Features

* Bump Versions ([70fe8ef](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/70fe8efc114d10df60ee56e1689262aa01cdf99b))

# [1.176.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.175.4...v1.176.0) (2024-09-19)


### Features

* Add compatibilityDate in nuxt config ([65cbfda](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/65cbfda48628d43cfed517ad1cea156356f97ff8))

## [1.175.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.175.3...v1.175.4) (2024-09-19)


### Bug Fixes

* UI updates ([153d729](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/153d7293cc1751cbc41faf3aba180db61b74501f))

## [1.175.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.175.2...v1.175.3) (2024-09-18)


### Bug Fixes

* mobile image size ([f8b68d9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f8b68d9349d801971acb2e8f8b594baa5170ad9d))

## [1.175.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.175.1...v1.175.2) (2024-09-18)


### Bug Fixes

* image optimizations ([92c40c4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/92c40c426acb0e71fa6fea1c37710360c0f9e7fc))
* package lock update ([49b1474](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/49b14749279b5b6b2485e93a9c1dde07cf5a85e7))

## [1.175.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.175.0...v1.175.1) (2024-09-18)


### Bug Fixes

* image fixes ([823048b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/823048bee1e4e926863503819d5553bbed5a21bf))

# [1.175.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.174.1...v1.175.0) (2024-09-18)


### Features

* Bump Versions ([aa9f7fa](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/aa9f7fa542db206336c73117bbba1314579d7515))

## [1.174.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.174.0...v1.174.1) (2024-09-17)


### Bug Fixes

* revert nuxt time ([23ea1cf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/23ea1cfe946acc0898275156605b14658c4fa181))

# [1.174.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.173.0...v1.174.0) (2024-09-17)


### Features

* Bump Versions and add vitalizer ([5ac7688](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5ac7688b57ab2fa3d82875535723096637bded97))

# [1.173.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.172.0...v1.173.0) (2024-09-17)


### Features

* redis cache ([27c0188](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/27c018814b065bd67ab581365d81983440976a9e))

# [1.172.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.171.0...v1.172.0) (2024-09-17)


### Features

* cookies and Google Analytics improvements ([e59cba7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e59cba780af4c6061448f6d83f21a7f28f4c5fdc))

# [1.171.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.170.1...v1.171.0) (2024-09-17)


### Features

* remove `nuxt-vitalizer` and NUXT_PUBLIC_GOOGLE_GSI_ENABLE config ([3e3a439](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3e3a439793d3139d74b79af6dd6b4af5401cd275))

## [1.170.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.170.0...v1.170.1) (2024-09-17)


### Bug Fixes

* remove redis storage for now ([4a74c83](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4a74c83f3cbec614b45c09ad01e55aa9bba9efa7))

# [1.170.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.169.1...v1.170.0) (2024-09-17)


### Bug Fixes

* unused var ([ee4c8c2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ee4c8c2f4fc3cb80acdcbe1b04eae4aca17d13b6))


### Features

* Auth improved, i18n refactor, cache some api endpoints and Bump Versions ([84c249e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/84c249ecf2ac9dc9fb179c3bbedcd844fd51d454))

## [1.169.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.169.0...v1.169.1) (2024-09-13)


### Bug Fixes

* only show available providers ([09b3079](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/09b3079ab53bd14e556775f353beea27aa76ae66))

# [1.169.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.168.0...v1.169.0) (2024-09-13)


### Features

* vitalizer disablePreloadLinks and disableStylesheets ([edb69dd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/edb69ddc129ccd012c73c4ba8f2c6c860909a097))

# [1.168.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.167.0...v1.168.0) (2024-09-13)


### Features

* remove `NUXT_PUBLIC_DJANGO_CANONICAL_URL` and add `NUXT_DJANGO_URL` + usage ([4ca1c1b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4ca1c1b3ce145a6fbfee251b51faa5a3fb07cb12))

# [1.167.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.166.0...v1.167.0) (2024-09-13)


### Features

* New Auth providers and support for web only providers, Bump Versions ([86f59ab](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/86f59ab0e381c6909129ef122e9559b726252ea7))

# [1.166.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.165.0...v1.166.0) (2024-09-09)


### Features

* Bump Versions, Zod reusable models to avoid dry and app improvements ([e4dce13](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e4dce135b5e9e35a2d963adca231a8f183502822))

# [1.165.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.164.0...v1.165.0) (2024-09-09)


### Bug Fixes

* ci fix ([b1decda](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b1decdafc3aef9b50845b63aa4887aab6ad97a0d))


### Features

* replace `pnpm` with `npm` and app improvements ([37e8da3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/37e8da3ff48216f6e239320a2f96f0def7ca3d80))

# [1.164.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.163.2...v1.164.0) (2024-09-08)


### Features

* lint improvements and Bump Versions ([20eac44](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/20eac44660130a0c5c2092f26536b7c548b5968f))

## [1.163.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.163.1...v1.163.2) (2024-09-07)


### Bug Fixes

* lint fix ([c2e677c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c2e677c94133d6bfd42d483db489fa637ec289ff))
* minor improvements ([7cd5648](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7cd5648d0dba5ea0b026d3626ba62b447d7a40d4))

## [1.163.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.163.0...v1.163.1) (2024-09-05)


### Bug Fixes

* update google gsi client onMounted with gsi.onLoaded ([9428ca7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9428ca7089b228baf4d99d17e35026bce04445f8))

# [1.163.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.162.2...v1.163.0) (2024-09-05)


### Features

* turnstile disabled by default, search ux updates, `useScript` for gsi client and `@nuxt/eslint` and `vue` versions bump ([b4f015a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b4f015a5da3a481b1856cc1b3a1c1aa6c8103633))

## [1.162.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.162.1...v1.162.2) (2024-09-05)


### Bug Fixes

* search results ([57e31ed](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/57e31edac6023c99adbd5ae23e6ea68472ee3488))

## [1.162.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.162.0...v1.162.1) (2024-09-05)


### Bug Fixes

* search result item prefetch on interaction only ([e4eaddc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e4eaddc074ac6ae299459a8a9c68f278316c4916))

# [1.162.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.161.0...v1.162.0) (2024-09-05)


### Features

* Bump versions and search page refactor ([3eaacec](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3eaacec09216a2176ddf5961d4c1fbd995530c0e))

# [1.161.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.160.0...v1.161.0) (2024-09-02)


### Features

* Bump Versions and fix search bar ([790fb83](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/790fb8362c653599eefa7fb423005458d089c43d))

# [1.160.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.159.0...v1.160.0) (2024-09-01)


### Bug Fixes

* remove useless vars ([25bfb8f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/25bfb8ff4a5acaaf1614857ce2f5b182b3fc3679))


### Features

* New search, `watchEffect` usage and Bump Versions ([57e197f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/57e197f2901c381358736ccc2c7aa96830bb5daa))

# [1.159.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.158.0...v1.159.0) (2024-08-29)


### Features

* Bump Versions ([19000d6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/19000d6c3542ade25084c706dc90a2c09215e06b))

# [1.158.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.157.0...v1.158.0) (2024-08-29)


### Features

* Bump Versions ([ff0228b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ff0228b678ee817d061970270a8b842f64876e74))

# [1.157.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.156.0...v1.157.0) (2024-08-28)


### Features

* Bump Versions ([afa4aec](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/afa4aec6441ef2522d6ed3d0acaec543f8f1d260))

# [1.156.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.155.1...v1.156.0) (2024-08-25)


### Features

* Bump Versions ([f4848d7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f4848d70e7ce51fdf1512b0778482f1e3b05f135))

## [1.155.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.155.0...v1.155.1) (2024-08-25)


### Bug Fixes

* rebuild pnpm ([9983f12](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9983f12dfa22b58546c7f1b8a5ad8c631ed493b5))

# [1.155.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.154.0...v1.155.0) (2024-08-24)


### Features

* Bump Versions, loading fallback component improve ([d39b4e5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d39b4e5f399461dd4b0354d610e091186d5e6e61))

# [1.154.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.153.1...v1.154.0) (2024-08-23)


### Features

* Improve all auth and add cache headers `cache-control` in Nuxt ([a6ecb08](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a6ecb0824bab853c184c1f7526c8b33dcd298650))

## [1.153.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.153.0...v1.153.1) (2024-08-23)


### Bug Fixes

* webauthn loggin ([7b70e26](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7b70e2691d57b79d9f4692aa36c21551fa45a46b))

# [1.153.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.152.1...v1.153.0) (2024-08-23)


### Features

* pass X-Forwarded-Host to backend API from nuxt server ([cbbd55e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cbbd55ece08ed97325e50b339ce0f2a5ee653c40))

## [1.152.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.152.0...v1.152.1) (2024-08-23)


### Bug Fixes

* webauthn ([023206f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/023206ff3f648de1d2dc6ea3a2ba7fff9d9bb11d))

# [1.152.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.151.2...v1.152.0) (2024-08-22)


### Features

* Bump Versions ([93bb052](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/93bb0522fe58edf2fa7959c9c2a9150216e5bc01))

## [1.151.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.151.1...v1.151.2) (2024-08-22)


### Bug Fixes

* setup initializeWebSocket fix ([2dfc4ac](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2dfc4ac6a396a69de9b2c96abc150df9a50bbdb7))

## [1.151.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.151.0...v1.151.1) (2024-08-22)


### Bug Fixes

* django hostname in websocket ([e937e89](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e937e89a037f5a4fcdd101ba8092b0b2338ed32d))

# [1.151.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.150.0...v1.151.0) (2024-08-22)


### Features

* Bump Versions ([41f0799](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/41f07994dcd60bd9e11973e20f0e9157caa78cb3))

# [1.150.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.149.0...v1.150.0) (2024-08-21)


### Features

* Auth improvements ([858a739](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/858a739ff56d944c93b3e5ec653b02108d8fba51))

# [1.149.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.148.4...v1.149.0) (2024-08-21)


### Features

* auth improvements ([cfc80da](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cfc80da74a9d740328bd2f50ac290339406ab460))

## [1.148.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.148.3...v1.148.4) (2024-08-21)


### Bug Fixes

* remove then from consent analytic methods ([37df468](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/37df468d929db003f0354864dbc434f55d1a32f3))

## [1.148.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.148.2...v1.148.3) (2024-08-21)


### Bug Fixes

* remove import.meta.dev from websocket ([89823e8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/89823e8b2830b6bd4e0de28c1f12fafce9792bd8))

## [1.148.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.148.1...v1.148.2) (2024-08-21)


### Bug Fixes

* websocket url fix ([77ba705](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/77ba705e4d1722bc42670e97f03e121269d740bb))

## [1.148.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.148.0...v1.148.1) (2024-08-21)


### Bug Fixes

* remove some console logs, catch some errors for debugging ([db983a1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/db983a1484e9fe477d99c3fae0bfe2a127a46e77))

# [1.148.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.147.0...v1.148.0) (2024-08-21)


### Features

* user notifications wip ([816d3f4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/816d3f460e9e32a5c80ae0aae7fc2875468d3cb4))

# [1.147.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.146.0...v1.147.0) (2024-08-19)


### Features

* Bump Versions and remove langs `en` and `de` and code minor improvements ([6ca8b01](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6ca8b013f368a80f1de30151c877fb514154c61e))

# [1.146.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.145.1...v1.146.0) (2024-08-17)


### Features

* More at Description ([a8f7f03](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a8f7f03b4b0f86531b81dacfe8e7ccf161282d9c))

## [1.145.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.145.0...v1.145.1) (2024-08-11)


### Bug Fixes

* type fixes for webauthn include ([245a047](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/245a04753857b7c49be724e619c48c7d83e58fc7))

# [1.145.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.144.0...v1.145.0) (2024-08-10)


### Features

* Bump Versions, bug fixes and use websocket for user notifications ([3d060ba](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3d060ba2829c2ab72ddd89a45ed9bd3d96add141))

# [1.144.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.143.0...v1.144.0) (2024-07-28)


### Features

* Bump Versions ([be3d3ec](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/be3d3ece01fa1c585e6e4c856293c0a7444aa9dc))

# [1.143.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.142.0...v1.143.0) (2024-07-26)


### Features

* translator tool fix, locale path usage and enable `en` and `de` for dev env, product tags implement and Bump Versions ([b19e3b2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b19e3b22ad50d73728dd4ddc207d2c63929b5e46))

# [1.142.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.141.0...v1.142.0) (2024-07-18)


### Features

* Bump Versions ([7347936](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/734793616edcde5880923ed6eb6d5ee6cc257e16))

# [1.141.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.140.0...v1.141.0) (2024-07-15)


### Features

* Bump Versions and add Cloudflare turnstile ([9497410](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/94974105e5916fefb141274f8985a745fc5b9cb7))

# [1.140.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.139.0...v1.140.0) (2024-07-04)


### Features

* Bump Versions and improve typing ([799c4e7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/799c4e7a3c6b49b43be42b5e67c2a1b25c4549e2))

# [1.139.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.138.0...v1.139.0) (2024-07-03)


### Features

* Bump Versions ([86e1328](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/86e132893b570334e060fa1926350b030d94e8b7))

# [1.138.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.137.0...v1.138.0) (2024-06-25)


### Features

* Bump Versions ([aebadff](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/aebadffc4a174b68146b81eb98ee816bbc3971c1))

# [1.137.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.136.0...v1.137.0) (2024-06-21)


### Features

* Bump Versions ([c08e005](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c08e005b723e89032320b4920db2a3f877ccc695))

# [1.136.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.135.0...v1.136.0) (2024-06-20)


### Features

* Bump Versions ([190baa6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/190baa6e72e77f03773fae5222c305fc702d9002))

# [1.135.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.134.0...v1.135.0) (2024-06-17)


### Features

* Bump Versions ([15bb202](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/15bb202c0d52821571e141b87e22f963940ef0a8))

# [1.134.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.133.0...v1.134.0) (2024-06-12)


### Features

* Bump Versions and prepare for Nuxt4 `app` folder structure ([d7aa1e5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d7aa1e5c4a853a356139fc1013b4c651ebbcedfb))

# [1.133.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.132.2...v1.133.0) (2024-06-11)


### Features

* Bump Versions and improvements ([43875d0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/43875d0080ab15ab4c8b4cf3221f7ac21d310e32))

## [1.132.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.132.1...v1.132.2) (2024-06-07)


### Bug Fixes

* **Dockerfile:** fix comment ([d2bbc6b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d2bbc6b18b49f593084b135f4f47a60a3012ca43))

## [1.132.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.132.0...v1.132.1) (2024-06-07)


### Bug Fixes

* **Dockerfile:** trying to install playwright ([a5098f2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a5098f217186a46728639fb41aa3d48b84166570))

# [1.132.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.131.0...v1.132.0) (2024-06-07)


### Features

* include playwright in dockerfile ([530ba99](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/530ba9968fc01680255a53a6dcfb6e082d497733))

# [1.131.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.130.1...v1.131.0) (2024-06-07)


### Features

* Bump versions add env var `NUXT_PUBLIC_DJANGO_STATIC_URL` and remove useless code ([fab8e13](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fab8e1385c7854ecc549787441cd4d46cff3636d))

## [1.130.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.130.0...v1.130.1) (2024-06-07)


### Bug Fixes

* change password fix ([11fdc68](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/11fdc68661ac650240010154a0441718b43effdd))

# [1.130.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.129.1...v1.130.0) (2024-06-07)


### Features

* Bump Versions and seo fixes ([e867471](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e867471e5bb1df5f0c7c56c179e172b44134f983))

## [1.129.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.129.0...v1.129.1) (2024-06-06)


### Bug Fixes

* test og image broken url ([2a75a0f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2a75a0f0c7aafd32890bd8bdbdc9b1e2665db47b))

# [1.129.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.128.0...v1.129.0) (2024-06-05)


### Features

* Bump Versions ([da8c833](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/da8c833d0928ad51d37f5c9c5a5e9b4b3ed3fdc5))

# [1.128.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.127.3...v1.128.0) (2024-06-05)


### Features

* merge config into `nuxt.config.ts` and add google analytics using nuxt scripts ([4821ef7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4821ef723e802d4a90d37d0bf24bdefd5791eec5))

## [1.127.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.127.2...v1.127.3) (2024-06-04)


### Bug Fixes

* Remove useless ordering options ([69b4087](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/69b40878aceb10036f2c248f7a52ec59cb7b7601))

## [1.127.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.127.1...v1.127.2) (2024-06-04)


### Bug Fixes

* account password change form fix ([559ead8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/559ead8100273be63f54c7cef8f70833e108d2cf))

## [1.127.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.127.0...v1.127.1) (2024-06-04)


### Bug Fixes

* remove console logs ([0059419](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/005941949c7fae9017aec9fbfcdae120022f486f))

# [1.127.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.126.3...v1.127.0) (2024-06-04)


### Features

* Authentication UI/UX fixes and improvements, account password change page implemented ([1ce9862](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1ce98625e1785c684454156acf2fb92e781998da))

## [1.126.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.126.2...v1.126.3) (2024-06-04)


### Bug Fixes

* nuxt ui links as computed and add console logs for debugging temporary ([07825bf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/07825bfcbce475c88b29e3816bb9bd7e0227e138))

## [1.126.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.126.1...v1.126.2) (2024-06-01)


### Bug Fixes

* mobile fixes ([46404f6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/46404f6146ab20742241c50b8d7a94161d91d083))

## [1.126.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.126.0...v1.126.1) (2024-06-01)


### Bug Fixes

* remove useless urls ([f7eb528](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f7eb528f52bef68f530b52beded656f8c3b3ea68))

# [1.126.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.125.0...v1.126.0) (2024-06-01)


### Features

* homepage desktop main slider ([bad4cc3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bad4cc33d1e2453b5750645c8c95ff3c17b86f37))

# [1.125.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.124.1...v1.125.0) (2024-06-01)


### Features

* Bump Versions ([34ba6d9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/34ba6d9104db3ab0b03a032f1aecc6a099a84596))

## [1.124.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.124.0...v1.124.1) (2024-06-01)


### Bug Fixes

* disable typecheck ([5e8cd34](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5e8cd34f0ee0652816bbd4e027f6f2fee8d26ba4))

# [1.124.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.123.0...v1.124.0) (2024-06-01)


### Features

* Api endpoints, composables and types implemented ([b5b3d9d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b5b3d9dc5978bd923eaf2ea3d62db07bf8e293d0))
* auth utils, pinia store, plugin, typing improvements and more ([204f60f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/204f60f35606e5ad868d24679fabd2554095d9eb))
* fixes and improvements ([bf4a68d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bf4a68d3bdf89acb88dee121b40553ae7b73cbe0))
* General client bug fixes ([0d1e421](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0d1e4210914cf5cd55e2d80b7406b8c8ff51fd28))
* init ([d08baf3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d08baf318e56fa9b9dc83e4c665f6565499eae7a))
* progress ([7eefeca](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7eefeca87d1b3793eaf436dda45cfbbc5c50b986))
* progress ([debb4bb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/debb4bb988031692b263d060be9ca4419b305d72))
* progress ([5a45e2e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5a45e2e9799f9e4f4cd3ccd72e67934742dfc172))
* progress ([47e588c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/47e588cb6bfcdda2a48a450f071d17642590cd44))
* progress ([a264227](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a264227aa752139119897d49972036c5a80a4714))
* progress on social logins via redirects ([159e6a7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/159e6a7515bf2e3f5c69c71c01e0057c3084c04f))
* session server improved ([836ba16](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/836ba160142fcfad667787e5b5795d50506a56f5))

# [1.123.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.122.0...v1.123.0) (2024-05-25)


### Features

* README.md ([0956381](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0956381513858c41ea0b25dd2479ff91b9cd96e3))

# [1.122.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.121.0...v1.122.0) (2024-05-19)


### Features

* Contact form ([3295a9e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3295a9e60b78498334412d6b098901711e34844c))

# [1.121.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.120.0...v1.121.0) (2024-05-19)


### Features

* static pages implemented ([f85c5c4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f85c5c4726a1cbc01d70fc45938a98e011d71e18))

# [1.120.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.119.0...v1.120.0) (2024-05-18)


### Features

* App improvements and fixes ([0a72eed](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0a72eed59e41df37b27a4fe31278114683c9a48a))

# [1.119.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.118.0...v1.119.0) (2024-05-18)


### Features

* Footer and pages ([065856a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/065856ab58278db5fb82c2901776f3c8db791205))

# [1.118.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.117.0...v1.118.0) (2024-05-18)


### Features

* blog category page ([3d2fb02](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3d2fb029da7314b264056dd0a40db040085256e2))

# [1.117.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.116.1...v1.117.0) (2024-05-18)


### Features

* Bump Versions ([d895b13](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d895b13a88ea7ba16dde4a1294fdd47b6b54ac20))

## [1.116.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.116.0...v1.116.1) (2024-05-16)


### Bug Fixes

* remove useless server type imports ([5b985c0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5b985c0634dab6daf37ae20f3740db41a6125a13))

# [1.116.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.115.0...v1.116.0) (2024-05-16)


### Bug Fixes

* Include forgotten endpoint ([03162df](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/03162df91107d860f2b20cba42e8e7a168131fd9))


### Features

* Wrap server API endpoints with try catch ([5951328](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5951328f4e51888bfcb965af8156e834d23f1184))

# [1.115.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.114.0...v1.115.0) (2024-05-16)


### Features

* Bump Versions and upload user profile image improve ([2af3e7a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2af3e7a6e0e20facf359cab9269ad1f15e42b3e1))

# [1.114.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.113.0...v1.114.0) (2024-05-15)


### Features

* Product image gallery and modal ([6ce5682](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6ce56827ddf1eba1c7af9311eaf802b07523446a))

# [1.113.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.112.0...v1.113.0) (2024-05-15)


### Features

* Cookie improvements and fixes ([6dddcc7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6dddcc77e41491afc5b9fcf2747f3ee9194d86dd))

# [1.112.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.111.0...v1.112.0) (2024-05-15)


### Features

* Bump Versions and improvements ([e32d6d6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e32d6d6dbbac267a90172819e75a3884b5983edc))

# [1.111.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.110.6...v1.111.0) (2024-05-14)


### Features

* Bump Versions and improvements ([8e5565f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8e5565f6faa1a1f808e6bbcd1dabcb0c486c6c1e))

## [1.110.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.110.5...v1.110.6) (2024-05-13)


### Bug Fixes

* search page cleanup ([600ae2a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/600ae2a12f42fe59a7c2d6de18359ab30b0e6a85))

## [1.110.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.110.4...v1.110.5) (2024-05-13)


### Bug Fixes

* component `BlogPostList` cleanup and refresh onReactivated ([7472892](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/74728925627de961b09ccda21d8a4b98c1ec439e))

## [1.110.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.110.3...v1.110.4) (2024-05-13)


### Bug Fixes

* remove some route-rules ([d55fcf3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d55fcf3944916d33a31c65d94b2d25912e8d596a))

## [1.110.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.110.2...v1.110.3) (2024-05-13)


### Bug Fixes

* cache ipx provider images ([becb73a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/becb73a2cbd8e926ec7c9bf0bd83d748b695427b))

## [1.110.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.110.1...v1.110.2) (2024-05-13)


### Bug Fixes

* lang update and add headers for some public routes ([17881d2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/17881d274dadc536491f0433471bf6b17692a902))

## [1.110.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.110.0...v1.110.1) (2024-05-13)


### Bug Fixes

* remove `dependencies` from package.json ([9726e95](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9726e951575cc5e8d5352890a5245bab6bca57d3))

# [1.110.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.109.1...v1.110.0) (2024-05-13)


### Features

* Improvements and fixes ([1f34807](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1f34807da3e6f52d3bafd4962fa896fe183369a5))

## [1.109.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.109.0...v1.109.1) (2024-05-13)


### Bug Fixes

* Revert some packages and bump versions ([e0885c4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e0885c41d520cfdb7b069e157d112fe74175e712))

# [1.109.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.108.0...v1.109.0) (2024-05-08)


### Features

* Bump Versions ([7c5bc71](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7c5bc718f8310fb8c1681c0b5db54cfded71bf89))

# [1.108.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.107.1...v1.108.0) (2024-05-08)


### Features

* Replace `bun` with `pnpm` ([3628c59](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3628c59e956efff8034f29aae34b03ecbab00507))

## [1.107.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.107.0...v1.107.1) (2024-05-07)


### Bug Fixes

* testing ci ([6363a1e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6363a1ed6a40419d11e0681c1466d528ea88d38a))

# [1.107.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.106.0...v1.107.0) (2024-05-07)


### Features

* Change username feature ([a9de1d9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a9de1d9df112b699104908cd29287365f3311bd5))

# [1.106.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.105.0...v1.106.0) (2024-05-07)


### Features

* Replace `pnpm` with `bun` ([2004d2f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2004d2fb181645f0c2f12951f968a4d43728e0fb))

# [1.105.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.104.0...v1.105.0) (2024-05-07)


### Features

* Mobile UI/UX improvements and Bump Versions ([1ccb2e6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1ccb2e696094c81eb47705169ae218086f82e727))

# [1.104.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.103.0...v1.104.0) (2024-05-06)


### Features

* **docker:** Bump Versions and code cleanup ([cb35b64](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cb35b6496892b092913130b45253101543b40db6))

# [1.103.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.102.0...v1.103.0) (2024-04-27)


### Features

* registration form component cleanup and add max submit count validation ([92b2477](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/92b2477ef17b3fbf91bddc850ab856b4a7b930b1))

# [1.102.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.101.0...v1.102.0) (2024-04-26)


### Features

* **docker:** Bump Node Versions ([f7078c6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f7078c6c83bfabb122be2e0a8d092e0ed71dd1f2))

# [1.101.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.100.1...v1.101.0) (2024-04-26)


### Features

* Add username in user account and remove some useless staff ([a28f2d4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a28f2d42687b014cb326ef220b8588b882a30e5f))

## [1.100.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.100.0...v1.100.1) (2024-04-25)


### Bug Fixes

* UI improvements ([8c24aea](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8c24aea8897a94a2a0da98f354d99ab70e55f1eb))

# [1.100.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.99.0...v1.100.0) (2024-04-25)


### Bug Fixes

* remove some useless staff ([c683c8a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c683c8a3e41172b0e0d48f885a68d0974421e586))


### Features

* Search blog posts ([1c2b3e6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1c2b3e6c5cbaf88b13f18ff9127d8b0cc164431f))

# [1.99.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.98.0...v1.99.0) (2024-04-23)


### Features

* UI/UX improvements ([cd33b8a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/cd33b8a117dc6b61dee91eddb03c561ff41fe64c))

# [1.98.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.97.0...v1.98.0) (2024-04-23)


### Features

* UI/UX improvements and new functionalities ([902d373](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/902d373c5ac3e95d51c4c54475dc789ded673c59))

# [1.97.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.96.0...v1.97.0) (2024-04-23)


### Features

* Add `required_error` from i18n in string zod fields ([b3cde53](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b3cde53ce7eaa5ab01ad738846cbbac392776250))

# [1.96.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.95.0...v1.96.0) (2024-04-23)


### Features

* UI/UX updates and use of nuxt-pages-plus for login, Bump Versions ([d8d2b5b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d8d2b5be94a2ddceda09d31c80d8d939b352d3dc))

# [1.95.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.94.0...v1.95.0) (2024-04-22)


### Features

* Default lang `el` by default ([04daefe](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/04daefedfa427203006d68a7b2e4f043769e5473))

# [1.94.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.93.0...v1.94.0) (2024-04-21)


### Features

* UI/UX improvements and add socials in mobile ([03ae333](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/03ae333f48fa0a7736966f030ec225c3d403e26f))

# [1.93.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.92.2...v1.93.0) (2024-04-21)


### Features

* Mobile footer ([bd298f4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bd298f4a8b6f351a1c25f09e08287036131a18e0))

## [1.92.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.92.1...v1.92.2) (2024-04-21)


### Bug Fixes

* nuxt instance unavailable error ([233daae](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/233daaea83223a462c965b7f7bb10e8b11f30a6a))

## [1.92.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.92.0...v1.92.1) (2024-04-20)


### Bug Fixes

* Remove lazy from fetch and async data ([1f7c905](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1f7c90548ddf27f119b60e2251af98cb45d96dde))

# [1.92.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.91.0...v1.92.0) (2024-04-20)


### Features

* Remove prettier, fix color theme, ui improvements ([9433f26](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9433f2645e204d0145be3d9faba239312fc77369))

# [1.91.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.90.0...v1.91.0) (2024-04-18)


### Features

* Bump Versions ([03515b0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/03515b076f751ebd1204aad4ebfb3a538c78a22c))

# [1.90.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.89.0...v1.90.0) (2024-04-17)


### Features

* Bump Versions ([769d81b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/769d81bc2c7c30acfc167fc2cbbe3072481e78e5))

# [1.89.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.88.0...v1.89.0) (2024-04-17)


### Features

* UI/UX improvements and Bump Versions ([9d53de7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9d53de74f937a5fc2dce07306352df41ae36e4ee))

# [1.88.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.87.0...v1.88.0) (2024-04-16)


### Features

* Bump Versions for npm and pnpm ([7944d7e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7944d7eb64db55cfa6eeca62b76c9be46c6cd842))

# [1.87.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.86.0...v1.87.0) (2024-04-15)


### Features

* Bump Versions ([49c3edb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/49c3edbca877f4d55adf40348574f9518d9d0d0b))

# [1.86.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.85.3...v1.86.0) (2024-04-13)


### Bug Fixes

* lint fix ([59a2a49](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/59a2a4922c615ca63a1a64a3c1875137fa4d8685))


### Features

* New API endpoints and replace `useFetch` usage with `$fetch` in already mounted components ([eabd67b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/eabd67b99128fd85756b32af02981d4c44d191dd))

## [1.85.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.85.2...v1.85.3) (2024-04-08)


### Bug Fixes

* hook client hint on app:beforeMount and minor ui fixes ([e47237d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e47237d43a743281ca81de0ae3b66ceb57264d54))

## [1.85.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.85.1...v1.85.2) (2024-04-06)


### Bug Fixes

* do not reload window client hints ([bbe59ba](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bbe59ba954cebe95a2385f16abd3d65190efccf8))

## [1.85.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.85.0...v1.85.1) (2024-04-06)


### Bug Fixes

* use cookie theme value in usages ([71ce995](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/71ce995e1ee00197acb895d34c150a4736b8ae26))

# [1.85.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.84.0...v1.85.0) (2024-04-06)


### Features

* client hints and add language in get requests ([319654b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/319654b4f6768251830a3d6c215167e3338e033a))

# [1.84.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.83.4...v1.84.0) (2024-04-04)


### Features

* Blog post comments / replies and likes ([bb354ae](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bb354ae968efba66189aff25237c4157c8e61aac))

## [1.83.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.83.3...v1.83.4) (2024-03-31)


### Bug Fixes

* improve layout ui ([996d84e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/996d84e75418373dc342f8586d5d1d0fe758ad72))

## [1.83.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.83.2...v1.83.3) (2024-03-31)


### Bug Fixes

* mobile blog post card ui fix ([57ad572](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/57ad5722b8b315e75111426eace23936b007623e))

## [1.83.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.83.1...v1.83.2) (2024-03-31)


### Bug Fixes

* page speed fixes ([f25830c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f25830c124a404acfe871df8177f025f88d35c0a))

## [1.83.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.83.0...v1.83.1) (2024-03-31)


### Bug Fixes

* Do not prerender homepage ([5c3b754](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5c3b7544b917134d7f98d3d8adf0b0fa8ae21677))

# [1.83.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.82.0...v1.83.0) (2024-03-31)


### Features

* Pagination and UI/UX improvements ([b2524fb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b2524fbff20576c75975fb51548cc39185d60a90))

# [1.82.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.81.0...v1.82.0) (2024-03-29)


### Features

* New generic pagination component ([b1f7148](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b1f71481231c0144fe717a30b9440d7a1340b1b4))

# [1.81.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.80.0...v1.81.0) (2024-03-29)


### Features

* Cursor pagination prototype at blog listing, code cleanup and Bump Versions ([db584e5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/db584e5bb7c8220f87b70707f208993cb92c2ccd))

# [1.80.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.79.0...v1.80.0) (2024-03-28)


### Features

* Ui improvements and Bump Versions ([7d009c2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/7d009c273b1aa129877b7cf6547f728ce97d4ab2))

# [1.79.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.78.0...v1.79.0) (2024-03-27)


### Features

* Translator improvements and Bump Versions ([14968ae](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/14968ae0ac02baa54b78c2144484a8124d44e51b))

# [1.78.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.77.0...v1.78.0) (2024-03-24)


### Features

* Bump Versions and minor fixes ([e4a9cb9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e4a9cb98e55e23179c44e50521002af64658da6b))

# [1.77.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.76.0...v1.77.0) (2024-03-23)


### Features

* Translator refactors ([05e3ad7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/05e3ad768283a99fb779030a5d8b33ab02cebcd1))

# [1.76.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.75.0...v1.76.0) (2024-03-21)


### Features

* Translator refactors ([39c9610](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/39c96106470f7bba86f537a7fc49515fc2347ce8))

# [1.75.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.74.0...v1.75.0) (2024-03-21)


### Features

* Translator refactors ([8c2da27](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8c2da27478ce8aecc7e09c78008b7b66f2ce218a))

# [1.74.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.73.0...v1.74.0) (2024-03-20)


### Features

* Bump Versions ([1daf3ca](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1daf3caf091093f186086f0f969d2e1dd552194b))

# [1.73.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.72.0...v1.73.0) (2024-03-20)


### Features

* cookies improvements and ui fixes ([c19d0d2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c19d0d27c64ee39d1e412adca7fee334c2e9f6f3))

# [1.72.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.71.1...v1.72.0) (2024-03-19)


### Features

* use default nuxt lint and ui improvements ([3152c5a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3152c5ade2fc67771b0279e21f24a17f43dda8fa))

## [1.71.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.71.0...v1.71.1) (2024-03-19)


### Bug Fixes

* prerender home route and route-rules adds ([77c7ca6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/77c7ca60f31d850b71fa6f175ee8bc922553cd18))

# [1.71.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.70.2...v1.71.0) (2024-03-19)


### Features

* Bump Versions ([963caaf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/963caaf75e33aaf478574e6268cdb2dd69d659fa))

## [1.70.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.70.1...v1.70.2) (2024-03-17)


### Bug Fixes

* revert nuxt version for now ([d02225e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d02225ed098027e18b84d1d39afd2cb5e1c0c702))

## [1.70.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.70.0...v1.70.1) (2024-03-17)


### Bug Fixes

* remove routes from sw.ts ([0df6899](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0df68994a043649876877490385d9c5358bd0528))

# [1.70.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.69.0...v1.70.0) (2024-03-17)


### Features

* Bump versions ui improvements and change public images path ([b2463c2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b2463c22838b40b38cb0c789bab58929ba16a25c))

# [1.69.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.68.0...v1.69.0) (2024-03-17)


### Features

* ui improvements ([a0a5223](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a0a52236bf4077899f22dae66b4d1ebeb43b6462))

# [1.68.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.67.5...v1.68.0) (2024-03-16)


### Features

* Bump Versions, remove redis cache for now, and registration form add messages ([dbcb9cd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/dbcb9cd672b33338ad2fd582249d04b72abe2c60))

## [1.67.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.67.4...v1.67.5) (2024-03-15)


### Bug Fixes

* update checkout ([1d2970b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1d2970be8142b4f9d1af47625bf575e27ce36a49))

## [1.67.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.67.3...v1.67.4) (2024-03-12)


### Bug Fixes

* cookies buttons fixed, in case of error in pages throw it ([b2fe22a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b2fe22a7fb50c459bfb69c5853f500988e4edcc6))

## [1.67.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.67.2...v1.67.3) (2024-03-10)


### Bug Fixes

* `weight` field at product type ([34ba4e5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/34ba4e5aba9096dda87c1f8fee2e17efb25b350d))
* Update `pnpm-lock` file ([a51b163](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a51b16328821d0b4c4ce2d3dafb6bbb414021cc6))

## [1.67.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.67.1...v1.67.2) (2024-03-08)


### Bug Fixes

* Product images API endpoint ([fe69bcb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fe69bcbfec67531051ddc47d4ecaba6c2ad6facb))

## [1.67.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.67.0...v1.67.1) (2024-03-08)


### Bug Fixes

* Run prettier and remove hardcoded generics from $fetch and useFetch ([165acea](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/165acea1335d065f4b7ecc571c5b986895dacee7))

# [1.67.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.66.1...v1.67.0) (2024-03-07)


### Features

* Blog comments and likes prototype, new utils for translation objects and Bump Versions ([3e41931](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3e419319a41114acf3ca6a1a1b567709770153c2))

## [1.66.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.66.0...v1.66.1) (2024-3-5)


### Bug Fixes

* **sw:** registerRoute for media stream images cache ([eb76925](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/eb76925baa547d9ec891c9c165a0469cc4ceb679))

# [1.66.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.65.1...v1.66.0) (2024-3-5)


### Features

* eslint use official nuxt3 module and Bump Versions ([27b9490](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/27b94903c6a145a8abc73593d18bab2a84aa9a9e))

## [1.65.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.65.0...v1.65.1) (2024-3-3)


### Bug Fixes

* response ui improvements ([d152cf1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d152cf135b53e0b856e0911620d969570a85161d))

# [1.65.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.64.0...v1.65.0) (2024-3-3)


### Features

* service worker pwa `injectManifest` option ([0f35d30](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0f35d30aaddbbb9bbb9393e2b8beccfbc0234e95))

# [1.64.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.63.0...v1.64.0) (2024-3-1)


### Features

* More at `Description` ([c0f2f77](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c0f2f7707f0c5301df85deb733607cabaab47fb0))

# [1.63.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.62.0...v1.63.0) (2024-2-16)


### Features

* replace `NuxtImg` usage with `ImgWithFallback`, minor naming improvements for types and Bump Versions ([8b8854c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8b8854cd930400e322a63d498e00538b0d6ab52a))

# [1.62.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.61.0...v1.62.0) (2024-2-14)


### Features

* Remove `native-slider` and use `NuxtUI` carousel, product page category filtering, new component `ImgWithFallback` and UI Improvements ([2bd6823](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2bd682387193341961bea7bf5afd1a416e452ef6))

# [1.61.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.60.0...v1.61.0) (2024-2-12)


### Features

* Ui Updates, remove ` JSON.stringify` from server api body and Bump Versions ([e131bae](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e131baec165f18d53186405ebf4bd5d98e25fdce))

# [1.60.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.59.0...v1.60.0) (2024-2-9)


### Features

* Bump Versions and Blog Post page ([bc3695d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bc3695db87955e15e598eb0f91a880a2d35f20c7))

# [1.59.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.58.0...v1.59.0) (2024-2-6)


### Features

* Bump Versions and new features ([b69d193](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b69d193765e497eac9086d151091afd076895e10))

# [1.58.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.57.1...v1.58.0) (2024-1-23)


### Bug Fixes

* **ci.yml:** set pnpm audit level to `critical` and lint fix ([60625fa](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/60625fa777b8e097c847d75a07b3472a303f5c07))


### Features

* Bump Versions ([5f88afe](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5f88afecabddca4c22a6a26641da405ca902617b))

## [1.57.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.57.0...v1.57.1) (2024-1-18)


### Bug Fixes

* remove `useLogger` usage ([78e1769](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/78e1769786ff937e9f870e95d5c41cf2ac302e96))

# [1.57.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.56.0...v1.57.0) (2024-1-18)


### Features

* Bump Versions ([c577716](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c577716332ca5eb463c35b6ec2cb3a7d4937a875))

# [1.56.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.55.0...v1.56.0) (2024-1-15)


### Features

* Bump Versions and add `prettier-plugin-tailwindcss` ([d329988](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d3299884a68ee94196dc84084796739a77585348))

# [1.55.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.54.0...v1.55.0) (2024-1-12)


### Features

* Bump Versions ([d5ee447](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d5ee447e6c53760e416f018d05c1f2da558f347c))

# [1.54.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.53.0...v1.54.0) (2024-1-9)


### Features

* Dynamic form improvements and multistep support, button component replaces and versions bump ([29635eb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/29635ebaa26bce52b1390f5c56ffaf803bd7ce47))

# [1.53.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.52.0...v1.53.0) (2024-1-3)


### Features

* Blog tags, ui improvements and versions bump ([0f95997](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0f95997500b4738b42b0e383b8cbd24bf68c4652))

# [1.52.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.51.0...v1.52.0) (2023-12-30)


### Features

* Bump versions and add breadcrumbs at product page ([b941bca](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b941bca94a50fd3bf7c86b8664d2e5b288424f05))

# [1.51.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.50.0...v1.51.0) (2023-12-29)


### Features

* New component for demo mode ([a6c1594](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a6c1594e3b2f4033ecb9dfc63773e23242e19773))

# [1.50.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.49.2...v1.50.0) (2023-12-28)


### Features

* Blog implemented and code improvements ([5c9203f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5c9203f8df6b9647aef1c5f72e9c164ff5df2ba5))

## [1.49.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.49.1...v1.49.2) (2023-12-23)


### Bug Fixes

* `container` css class improved and ui fixes ([e6c165e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e6c165e9822fe55877c7f0971337612821ea0b57))

## [1.49.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.49.0...v1.49.1) (2023-12-22)


### Bug Fixes

* remove container from tailwindcss ([251ac3b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/251ac3b2cd748cd0422c9260131ad254a3d4764a))

# [1.49.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.48.0...v1.49.0) (2023-12-22)


### Features

* ui improvements ([868227c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/868227ca5ce5ede97addde6ce54feb860988f130))

# [1.48.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.47.1...v1.48.0) (2023-12-22)


### Features

* ui improvements ([becf3ac](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/becf3ac6513ae9ab58286bd9d40abdee408097d6))

## [1.47.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.47.0...v1.47.1) (2023-12-21)


### Bug Fixes

* temporary remove breadcrumbs and minor ui fixes ([b399369](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b399369c663e2fc47f4cf28ceccc56af27ab32e6))

# [1.47.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.46.1...v1.47.0) (2023-12-21)


### Features

* Bump versions, replace hardcoded scss with tailwind ([ac9bea7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ac9bea70fd49a1be2f2a71500c35bbf98cbe54cc))

## [1.46.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.46.0...v1.46.1) (2023-12-20)


### Bug Fixes

* `floor` and `locationType` type fixing and vee-validate `defineInputBinds` replace with `defineField` ([f7b91a0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f7b91a0696dd6bd492ae6ef7532f7e0bc91c6a64))

# [1.46.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.45.1...v1.46.0) (2023-12-20)


### Features

* Add `nuxt-delay-hydration` and versions bumps ([925bb02](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/925bb0278d04b43329d2316cb5ae503da4d8c1a2))

## [1.45.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.45.0...v1.45.1) (2023-12-19)


### Performance Improvements

* `v-calendar` optimize ([9eeba12](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9eeba1279388b84400a94f147a6741a3050158c9))

# [1.45.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.44.0...v1.45.0) (2023-12-19)


### Features

* Bump versions and install ([ed9a314](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ed9a3145e76469f14619283eb6e0632f9eff8d14))
* i18n files split, translator rewrite and add tests, versions bump ([8fcd184](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8fcd1841971ca38ea3937bcb955bb1e77d7a0387))

# [1.44.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.43.0...v1.44.0) (2023-12-12)


### Features

* Bump versions, add config types and lazy load lottie component usage ([098c2ae](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/098c2ae449e028795ecf6e0a561b37d79b63c0ce))

# [1.43.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.42.0...v1.43.0) (2023-12-11)


### Features

* Bump versions, `inlineSSRStyles` enable and `idb.ts` check prerender ([59979b5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/59979b55fbd938850e7400a84cd44333c3945257))

# [1.42.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.41.0...v1.42.0) (2023-12-11)


### Features

* Bump versions ([a889e23](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a889e23501f4731d17d9a7e20047ad8c1e56d137))

# [1.41.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.40.0...v1.41.0) (2023-12-10)


### Features

* type and ui improvements ([03848ad](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/03848ad32a06ca8fa683ab9736524c37c43ee432))

# [1.40.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.39.0...v1.40.0) (2023-12-8)


### Features

* Native slider performance improve and new features, ui updates and versions bump ([16d9c94](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/16d9c9468a16774b42d74d49d1ba1b28de73a0e9))

# [1.39.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.38.0...v1.39.0) (2023-12-6)


### Features

* css size reduce and ui improvements ([6f3876a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6f3876abbd0951d59ebbf65692727bd85ae6eda9))

# [1.38.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.37.1...v1.38.0) (2023-12-6)


### Features

* Add module `pinia-persistedstate` ([10c4865](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/10c4865343254ae03aef3fc5bd38b7a1539af8b1))

## [1.37.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.37.0...v1.37.1) (2023-12-6)


### Bug Fixes

* seo ui fixes ([d54271b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d54271b6cd996639798fa49acb13dc9fea25598d))
* unused var remove ([38266d4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/38266d4d183694aa95bf3c77185e4ce8f4c5e746))

# [1.37.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.36.0...v1.37.0) (2023-12-6)


### Features

* product listing image optimize and add `html-validator` lib ([845a6c7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/845a6c7504b76a2be422bc3941db85a0ed0237a3))

# [1.36.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.35.1...v1.36.0) (2023-12-6)


### Features

* Bump versions. ([32befb9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/32befb94e4bd12ed1158d59ddd5039902dd4062e))

## [1.35.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.35.0...v1.35.1) (2023-12-5)


### Bug Fixes

* remove console.debug, guest cart fix ([ebfddd6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ebfddd6d9089f4f2308775ebefd3533dd29c5854))

# [1.35.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.34.0...v1.35.0) (2023-12-5)


### Features

* Testing components and pages remove, pwa fixes and versions bump ([1ab0e1a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1ab0e1a6a5cdc222bdc7f6b86a6bd4db68bc6fba))

# [1.34.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.33.0...v1.34.0) (2023-12-4)


### Features

* add runtime config default fallbacks ([008b228](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/008b228da9572f1b07cb4dd327629a5934e3a0d3))

# [1.33.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.32.4...v1.33.0) (2023-12-4)


### Features

* Bump versions. ([be6ea19](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/be6ea19a48dc79de427dacf9776822cab7c4444b))

## [1.32.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.32.3...v1.32.4) (2023-12-3)


### Bug Fixes

* `env` var fix and enable prerender for home ([216ac5c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/216ac5c691beec85380ba2afd5ab7077d1a4d8ea))

## [1.32.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.32.2...v1.32.3) (2023-12-3)


### Bug Fixes

* remove prereder homepage for now ([e37ed7f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e37ed7f2885d855923b5e3a8c2a920a710f846ef))

## [1.32.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.32.1...v1.32.2) (2023-12-3)


### Bug Fixes

* create .env ([63d44d6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/63d44d676c7659ee7009830f15bd12c4765fb752))

## [1.32.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.32.0...v1.32.1) (2023-12-3)


### Bug Fixes

* docker.yml env fix ([8846dfc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8846dfc52de63d10aea2cab5c62d8c9157afbd7f))

# [1.32.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.31.0...v1.32.0) (2023-12-3)


### Features

* update "packageManager" version and update env in `docker.yml` ci file. ([6974c81](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6974c8160367db8a9806da4bb2898f0f71a64afc))

# [1.31.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.30.0...v1.31.0) (2023-12-3)


### Features

* More at `Description` ([d072c95](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d072c9534ab8c734715e320ece241766df8fb444))

# [1.30.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.29.0...v1.30.0) (2023-11-25)


### Features

* Add domain in cookies for auth ([a19d355](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a19d355cd9124746cfc36a30e887057f1af5f5eb))

# [1.29.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.28.1...v1.29.0) (2023-11-25)


### Features

* add `nuxt-vitest` ([c7d07f7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c7d07f7d391b7866cb486d70520443cad6b3d03a))

## [1.28.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.28.0...v1.28.1) (2023-11-23)


### Bug Fixes

* Add defaults at config `i18n` and `pwa` ([f8084a9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f8084a955a5ae179aeb91c84f86292d44a874fe1))

# [1.28.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.27.0...v1.28.0) (2023-11-23)


### Features

* Bump Versions ([b428dbd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b428dbdd5ab54075856c76b143fb1c8f376abe38))
* Bump Versions and build app ([57c8f2e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/57c8f2e70d3973aa5da809d9fb8bcfe1fa628883))

# [1.27.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.26.0...v1.27.0) (2023-11-21)


### Features

* Bump Versions ([5ec861c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5ec861ca7d676fc1c3778b60bd0582f898cb00a4))

# [1.26.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.25.2...v1.26.0) (2023-11-20)


### Features

* Bump Versions and debug for production temporary ([1ad9815](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1ad98155473c449efb8db96d281979232e4778c7))

## [1.25.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.25.1...v1.25.2) (2023-11-17)


### Bug Fixes

* remove slash from backend api calls ([3317723](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/331772318064cd2d8e615dab5020f11e76c36e77))

## [1.25.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.25.0...v1.25.1) (2023-11-17)


### Bug Fixes

* remove prerender ([c13528e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c13528ebbe3dbc04a3fae74383c26b864437190f))

# [1.25.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.24.2...v1.25.0) (2023-11-17)


### Features

* prerender home page and fix media stream url cache in pwa ([8e7a81d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8e7a81dd353c31ce9b188789a37dad2c5c6f4a05))

## [1.24.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.24.1...v1.24.2) (2023-11-16)


### Bug Fixes

* add fallback at config values ([e9c0fab](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e9c0fab7aee57c06f85cc26266fb767cc694436e))

## [1.24.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.24.0...v1.24.1) (2023-11-16)


### Bug Fixes

* cookie names fix ([04a142d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/04a142dc21b0cbfaf9ab44e813c6970bce7eb8bc))

# [1.24.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.23.0...v1.24.0) (2023-11-16)


### Features

* Bump Versions ([60255b5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/60255b5bf9ac582a74bd1809a0bbaacd19f08876))

# [1.23.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.22.0...v1.23.0) (2023-11-14)


### Features

* Bump Versions ([930f614](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/930f614c890b356e464aaa4c4447fc2fbaddc913))

# [1.22.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.21.2...v1.22.0) (2023-11-12)


### Features

* update env and runtime-config ([9fda99c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9fda99cd9315b928a844c325803375860840ec85))

## [1.21.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.21.1...v1.21.2) (2023-11-12)


### Bug Fixes

* config update ([1993baa](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1993baa1e7a18fbcb26bed34d125466706f2d8f3))

## [1.21.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.21.0...v1.21.1) (2023-11-12)


### Bug Fixes

* update `runtime-config.ts` remove defaults ([661049f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/661049ff8b5dbda7810469c1b52efd2cd51b8e97))

# [1.21.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.20.0...v1.21.0) (2023-11-11)


### Features

* Bump Versions ([da99249](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/da99249bc19cc9db6a09def5a0235b71edec181d))

# [1.20.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.19.0...v1.20.0) (2023-11-09)


### Features

* Bump versions. ([80617cf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/80617cf950cfaf0be5ff6bfe7b7af337128d000a))

# [1.19.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.18.3...v1.19.0) (2023-11-06)


### Features

* Add try catch in `useAuthSession.ts` method `createCookieObject`, pwa added screenshots. ([a625300](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a625300d94c7682b2f3f1d52d0490693c836cf31))

## [1.18.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.18.2...v1.18.3) (2023-11-06)


### Bug Fixes

* **Dockerfile:** pm2 fix. ([89b90d4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/89b90d4bcd52e785fdc9659ad882eb25f352ddab))

## [1.18.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.18.1...v1.18.2) (2023-11-06)


### Bug Fixes

* **Dockerfile:** Remove useless steps. ([82e627f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/82e627f5fd46f4de118c56d4d3bde70155684f0d))

## [1.18.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.18.0...v1.18.1) (2023-11-06)


### Bug Fixes

* **Dockerfile:** Remove `--prod` flag. ([37ab4cf](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/37ab4cf77ad1a1631b25eef8c46130d98b0139cf))

# [1.18.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.17.0...v1.18.0) (2023-11-06)


### Features

* include `@nuxtjs/tailwindcss` and `Dockerfile` use pnpm. ([1d0bb15](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/1d0bb15664eff31d2399cbddd6a035a97a706db0))

# [1.17.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.16.2...v1.17.0) (2023-11-06)


### Bug Fixes

* **ci.ym:** audit level adjust. ([a43a0a4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a43a0a4813fc006c396628f0550211bb03ed673a))
* **package.json:** Update package manager and engines. ([f531bac](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f531bac7648a838291a82a07f40adf21ccd7058f))


### Features

* use pnpm. ([eee00d9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/eee00d9a49e4ee0eb755f2755472c7c816d4646e))

## [1.16.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.16.1...v1.16.2) (2023-11-05)


### Bug Fixes

* revert `vue-datepicker` version to 7.2.0 ([0d12b6b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0d12b6b481a0ae1c176d2a0c1d7afb0dba803c41))

## [1.16.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.16.0...v1.16.1) (2023-11-05)


### Bug Fixes

* rebuild `package-json`. ([f724515](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f724515ee639c35446683f3fdd553778e667fcbe))

# [1.16.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.15.1...v1.16.0) (2023-11-05)


### Features

* update ci `setup-node` to v4, versions bump, pagination vue components ui fix. ([a9fb662](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a9fb662fc75d914588ce29d714ebbd28eada2539))

## [1.15.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.15.0...v1.15.1) (2023-11-03)


### Bug Fixes

* Reduce lottie bundle size. ([5e7c36e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/5e7c36ebddf209a220f31931286ddec7e82540a5))

# [1.15.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.14.0...v1.15.0) (2023-11-03)


### Features

* Useless components removed, versions bump. ([15e3736](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/15e3736528082c93193f529a664b6280bb873d2e))

# [1.14.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.13.1...v1.14.0) (2023-10-31)


### Bug Fixes

* `docker.yml` Update dockerfile path, versions bump docker updates. ([6a9b255](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6a9b2550142bcdd1b7c386a6e98e793af7ab8414))
* Versions bump and build. ([b762eb4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b762eb4af059963b161efccc75c0bbeb13e7b94b))


### Features

* **docker.yml:** add requirements for github actions cache. ([9ac56e9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9ac56e971fa70936e87aad9f12573cbdc20b357b))

## [1.13.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.13.0...v1.13.1) (2023-10-29)


### Bug Fixes

* Docker fixes. ([96d1f68](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/96d1f6810a3f0efb0bf8d57ba39986d88ff8cbe4))

# [1.13.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.12.4...v1.13.0) (2023-10-26)


### Features

* Preparing for docker setup. ([4047602](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4047602643edbd4501733691982dc01f68204c76))

## [1.12.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.12.3...v1.12.4) (2023-10-17)

### Bug Fixes

- **Dockerfile:** add safe dir. ([6fd4b1f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6fd4b1feaf9b73fc11500957345ca34625902d2e))

## [1.12.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.12.2...v1.12.3) (2023-10-17)

### Bug Fixes

- **Dockerfile:** add `apk add --no-cache git` and `ENV NODE_OPTIONS` ([1260212](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/126021290db200127b6209eb1d7b0e5b8bc67e40))

## [1.12.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.12.1...v1.12.2) (2023-10-17)

### Bug Fixes

- **Dockerfile:** pathing improvements. ([e86d8a9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e86d8a905f5b42c6d85d1b0f19abd14edadb9ff3))

## [1.12.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.12.0...v1.12.1) (2023-10-17)

### Bug Fixes

- **Dockerfile:** remove `NODE_OPTIONS` flag. ([0db37e4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/0db37e4e85b9711b59671c9cd5202c09878df163))

# [1.12.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.11.1...v1.12.0) (2023-10-17)

### Features

- More at `Description` ([649f08d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/649f08d29b25ab512301f6bb4862c4cbbe57800e))

## [1.11.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.11.0...v1.11.1) (2023-10-08)

### Bug Fixes

- form usage fixes (pending to replace forms with `DynamicForm` component) and style improvements. ([afb2d80](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/afb2d80e2cb1d30a88040201f1efb8512f49cee5))

# [1.11.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.10.0...v1.11.0) (2023-10-08)

### Features

- Dynamic Form, validate with zod, ui from Nuxt ui library, form managment using vee-validate. ([3f6722c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/3f6722cb00ba46ee083e89f69bf75843220c2c02))

# [1.10.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.9.0...v1.10.0) (2023-10-06)

### Features

- More at `Description` ([96a6b25](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/96a6b25cd82b9973c3ecc3c0a75c82a929f45efa))

# [1.9.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.8.6...v1.9.0) (2023-09-25)

### Features

- **ci:** Use actions/checkout@v4 and versions bump ([8d3150a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8d3150a66c80bbba239948bc088d4d60f5dcb6ae))

## [1.8.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.8.5...v1.8.6) (2023-09-25)

### Bug Fixes

- **Dockerfile:** Add ENV PNPM_HOME ([57a64e1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/57a64e1ab753078dcc2bf977356a633e184c4c7f))

## [1.8.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.8.4...v1.8.5) (2023-09-25)

### Bug Fixes

- **Dockerfile:** Run pnpm setup ([16d1f32](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/16d1f32a49eae7c99e5c23b1e3683f27d6d5aec8))

## [1.8.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.8.3...v1.8.4) (2023-09-25)

### Bug Fixes

- **Dockerfile:** Update node version. ([be9e4ff](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/be9e4ffc15d7eb5f1cc8ff1c9f4c46f292470ead))

## [1.8.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.8.2...v1.8.3) (2023-09-25)

### Bug Fixes

- **Dockerfile:** Fix flow. ([9dda436](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9dda436c2ca23532213dc49905c863f7d64c95f6))

## [1.8.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.8.1...v1.8.2) (2023-09-25)

### Bug Fixes

- **Dockerfile:** Fix flow. ([b5f8468](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b5f8468b3f004505fb639fb04aeb3d3bf4fb8f37))

## [1.8.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.8.0...v1.8.1) (2023-09-24)

### Bug Fixes

- **server:** Error handler await error. ([b1602d1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b1602d16d15e2b005d5528a7316d468b3f5308e8))

# [1.8.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.7.1...v1.8.0) (2023-09-22)

### Features

- Changes Below ([962ce21](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/962ce21eb0383aa3ffa39425f06f28f924ff0ce7))

## [1.7.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.7.0...v1.7.1) (2023-08-25)

### Bug Fixes

- Product Review create/update fix for translation field, some image optimazations ([bed232f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bed232fd42141dfbf9d9874e57969a601c1a6fee))

# [1.7.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.6.1...v1.7.0) (2023-08-24)

### Features

- Type fix FetchError usage, lints open, package versions bump ([fc9442b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fc9442b1258463ca30b5d18cb6b426cc8bb2d824))

## [1.6.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.6.0...v1.6.1) (2023-08-17)

### Bug Fixes

- test minor fix and versions bump. ([dcfe384](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/dcfe384c122bb7239e9a1a449c02c48300c199a0))

# [1.6.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.5.0...v1.6.0) (2023-08-16)

### Features

- **app:** Cookies module refactor, tests minor updates, vee-validate.ts config added, new useTranslationExtractor composable. ([d683f79](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d683f791ed1d898ed761d97fdfb8985a49e263c5))
- **app:** sass improvements, nuxt.run.xml added for testing configuration in jetBrains editors, .stylelintrc.cjs added, new 404 page prototype, .dockerignore and .gitignore updated. ([241429e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/241429e74b6edf0b7b55000010f5b00551b15f22))

# [1.5.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.4.18...v1.5.0) (2023-07-11)

### Features

- **app:** nuxt.config.ts split configs , introduce tailwind and stylelint official modules and global.d.ts rename to uplugin-icons.d.ts ([6fa5034](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6fa5034e1c621fe2bc7d318dc455a1fd8f610080))

## [1.4.18](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.4.17...v1.4.18) (2023-07-11)

### Bug Fixes

- **trailingSlashes:** Added, nitro crawlLinks and baseUrl remove ([8cdeeea](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8cdeeea85e10c45ec550c277e38ef0412ced01e7))

## [1.4.17](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.4.16...v1.4.17) (2023-07-10)

### Bug Fixes

- **workflows:** Trying to push to docker ([6dde62d](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6dde62d49e226c87e31d28fe16d628f3a5078475))

## [1.4.16](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.4.15...v1.4.16) (2023-07-10)

### Bug Fixes

- **workflows:** Trying to push to docker ([4ccbdbd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4ccbdbdf5d900a615214ef4a39de000aa7192b52))

## [1.4.15](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.4.14...v1.4.15) (2023-07-10)

### Bug Fixes

- **workflows:** Trying to push to docker ([11e1151](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/11e1151faa318c63e50b0bc1f9003a74fb01c85d))

## [1.4.14](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.4.13...v1.4.14) (2023-07-10)

### Bug Fixes

- **workflows:** Trying to push to docker ([97884ef](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/97884ef8e3ffb77d7318ce00ed6e3b60372886e5))

## [1.4.13](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.4.12...v1.4.13) (2023-07-10)

### Bug Fixes

- **workflows:** Trying to push to docker ([2743078](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/2743078e88c88bdb7e829e40b12d7e991fc1faab))

## [1.4.12](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.4.11...v1.4.12) (2023-07-10)

### Bug Fixes

- **workflows:** Trying to push to docker ([fa1ccee](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fa1cceec785c7224026ad6328d43de0d24e0cd64))

## [1.4.11](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.4.10...v1.4.11) (2023-07-10)

### Bug Fixes

- **workflows:** Trying to push to docker ([8f2de2a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/8f2de2ad26b53dff17a26c776c435618cdb8f2bb))

## [1.4.10](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.4.9...v1.4.10) (2023-07-10)

### Bug Fixes

- **workflows:** Trying to push to docker ([e6c68fd](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/e6c68fd3da0293ecd2c920b92fb1a4ddf405681d))

## [1.4.9](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.4.8...v1.4.9) (2023-07-10)

### Bug Fixes

- **workflows:** Trying to push to docker ([b308c87](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b308c87494810e9effc4e2535379d4d4707282ed))

## [1.4.8](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.4.7...v1.4.8) (2023-07-10)

### Bug Fixes

- **workflows:** Trying to push to docker ([ca5bcc4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ca5bcc48bdba5eb52ba07cd8714b195b7f0b0ce4))

## [1.4.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.4.6...v1.4.7) (2023-07-10)

### Bug Fixes

- **workflows:** remove npm-publish-github-packages as job is done in ci.yml ([d594006](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d594006271726f1d49e7990c48f60cdee1bb4407))

## [1.4.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.4.5...v1.4.6) (2023-07-10)

### Bug Fixes

- **workflows:** Trying to push to docker ([bcef1e4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/bcef1e4c5f63f52d84fd175254c0452e81bc72d2))

## [1.4.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.4.4...v1.4.5) (2023-07-10)

### Bug Fixes

- **workflows:** Trying to push to docker ([c47ef7f](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c47ef7f6736200bf48f13011c1091d88f7d1d615))

## [1.4.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.4.3...v1.4.4) (2023-07-10)

### Bug Fixes

- **workflows:** Trying to push to docker ([9f71d19](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/9f71d19f4836b095480b43391ee73c9dae5f4997))

## [1.4.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.4.2...v1.4.3) (2023-07-10)

### Bug Fixes

- **workflows:** Trying to push to docker ([b6851e4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b6851e443eedd172302162c017a961906c882924))

## [1.4.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.4.1...v1.4.2) (2023-07-10)

### Bug Fixes

- **workflows:** Trying to push to docker ([ab9e448](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/ab9e44893e1c892dc67698aa01f70e345fdf387d))

## [1.4.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.4.0...v1.4.1) (2023-07-10)

### Bug Fixes

- **workflows:** Trying to push to docker ([b29ac54](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/b29ac540f486cdba4cdc417c1f303c9b118b4985))

# [1.4.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.3.1...v1.4.0) (2023-07-09)

### Features

- **pm2:** Added pm2 prototype ([6199a3b](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6199a3b10ad77f8dda3ef05bb704f998013ae740))

## [1.3.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.3.0...v1.3.1) (2023-07-09)

### Bug Fixes

- **workflow:** Trying to normalize the C ([643e87a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/643e87a1528338dbfe5f7a640b573d858ade4b96))

# [1.3.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.2.2...v1.3.0) (2023-07-09)

### Features

- **package.json:** Versions bump ([adc4628](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/adc46286b56603753aad5c3cabf8588cd25314e5))

## [1.2.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.2.1...v1.2.2) (2023-07-09)

### Bug Fixes

- **workflows:** Trying to push to npm ([a3a9920](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a3a99208de1289183384320651c6781911d46892))

## [1.2.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.2.0...v1.2.1) (2023-07-08)

### Bug Fixes

- **repo:** Name fixed ([4f64c4a](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4f64c4a03db76ee3c1e35625cc65853efc4d01c1))

# [1.2.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.1.7...v1.2.0) (2023-07-08)

### Features

- **package.json:** versions bump ([706ee1e](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/706ee1e89c3d15471a0b9be23d7dbccc23a37ffe))

## [1.1.7](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.1.6...v1.1.7) (2023-07-07)

### Bug Fixes

- **npm-publish-github-packages.yml:** Commented out tests for now ([c2aa758](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/c2aa758982643b7602d156b223d3136c85b04bca))

## [1.1.6](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.1.5...v1.1.6) (2023-07-07)

### Bug Fixes

- **workflows:** npm publish on release published ([a83a5ae](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/a83a5ae324747f4a60292fe158b6e325e0f9f399))

## [1.1.5](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.1.4...v1.1.5) (2023-07-07)

### Bug Fixes

- **tsconfig.json:** remove nuxt-seo-kit.d.ts and add "exclude": ["node_modules"} in tsconfig ([4d79c76](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4d79c763bfcf83e21b36036ea9641d13b51202c3))

## [1.1.4](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.1.3...v1.1.4) (2023-07-07)

### Bug Fixes

- **typos:** Fix typing from useRuntimeConfig and add a dts for nuxt-seo-kit ([d455906](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d4559067f3b118543a415617d0b149cdda7e4753))

## [1.1.3](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.1.2...v1.1.3) (2023-07-07)

### Bug Fixes

- **typos:** Fix typing from useRuntimeConfig ([f96c7e1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/f96c7e1780eef29a368b6112955cda37457eb85e))

## [1.1.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.1.1...v1.1.2) (2023-07-07)

### Bug Fixes

- **docker.yml:** image fix ([6ff2f93](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6ff2f9356e5606fef9450aaada2fb11e6fffd028))

## [1.1.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.1.0...v1.1.1) (2023-07-07)

### Bug Fixes

- **package.json:** remove plugin npm ([4b214bb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/4b214bb8118709d957413227ca656b2f2cdb280e))

# [1.1.0](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.0.2...v1.1.0) (2023-07-07)

### Features

- **docker:** Add Dockerfile ([08ddeeb](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/08ddeeb01e2ba9377555f55fbfa57df075858881))

## [1.0.2](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.0.1...v1.0.2) (2023-07-07)

### Bug Fixes

- **package.json:** Updated ([eac0ddc](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/eac0ddcaf7e269a3f7eb5fa12257e9b9b205f459))

## [1.0.1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/compare/v1.0.0...v1.0.1) (2023-07-07)

### Bug Fixes

- **workflows:** workflow testing ([fcd6860](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/fcd68608509f2c1a7485d09542a4257cfc889374))

# 1.0.0 (2023-07-07)

### Bug Fixes

- **package.json:** fix repo url ([d88c7d1](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/d88c7d1b8236abc6959ebbbcb3bc6992366e3ee5))

### Features

- **.github:** Added workflows and run lint and prettier ([6397e7c](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt/commit/6397e7cd976124a798605c2fb20dfb4aa79ee047))
