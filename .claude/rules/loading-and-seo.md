---
paths:
  - "nuxt.config.ts"
  - "shared/constants/{clientChunks,prerender}.ts"
  - "app/plugins/{chunk-reload,startup-guard,startup-complete}.client.ts"
  - "app/composables/{usePageHold,useLostPart,setups}.ts"
  - "app/utils/{loadAgain,startupGuard}.ts"
  - "app/components/Product/AssuranceLine.vue"
  - "server/middleware/5.tenant-canonical.ts"
---

# SEO, caching, chunks and reloads

Read this before you change route rules, code splitting, the sitemap, or anything that reloads a page.

## SEO

- The `@nuxtjs/seo` suite gives the sitemap, Schema.org (minified) and the link checker (not in
  production). OG Image is off.
- The sitemap leaves out account, cart and checkout, is cached per host by the `/sitemap.xml` route rule and
  is purged by Django. How it, the news sitemap, the feeds and `robots.txt` are built is in
  `server-feeds.md`.
- The module's canonical redirect is off. `server/middleware/5.tenant-canonical.ts` enforces each store's
  canonical host.

## Route rules, build and hints

- Immutable caching for `/_nuxt/**`, static assets, images, CSS and JS. CORS only on `/_nuxt/**`.
- Nitro compresses with gzip and brotli. Nothing is prerendered at build: the pages of `PRERENDERED_ROUTES`
  are drawn per store and cached with `swr`.
- `runtimeConfig.public.version` comes from `package.json`.
- One `preconnect` to the store's media origin, rendered by `setupPageHeader` without `crossorigin`
  (images load no-cors). None to the static origin or Google.
- Experimental: `typedPages`, `asyncContext`, `inlineRouteRules`, `nitroAutoImports` (kept until evlog's
  `log` works without it) and `emitRouteChunkError: 'manual'`.
- No source maps (`sourcemap: false`): nothing reads them, and Nitro would serve them. To size a chunk
  once, build locally with `sourcemap.client: true` and keep the maps out of the image.

## Client chunks

`shared/constants/clientChunks.ts` (read by `codeSplitting` in `nuxt.config.ts`) adds three groups over
rolldown's automatic split, which alone makes one file per distinct set of importing chunks.

| Group | Holds |
|---|---|
| `eager` | The entry's static closure |
| `lazy-shared` | Lazy modules that at least `SHARED_CHUNK_MIN_ENTRIES` lazy chunks reach, so a library few pages use stays out |
| `route-boot` | What a first render awaits before the page body: route shells, named middleware, `i18n.config`, the `default` and `checkout` layouts |

- Every visitor downloads the last two, so the build fails past `CLIENT_CHUNK_BUDGET_BYTES`.
- A page file's static imports land in `route-boot`, so keep page files thin. A route or layout that cannot
  be thin stays out of `ROUTE_BOOT_SOURCE`.
- `nuxt.config.ts` records what was measured and rejected.
- Measure a chunking change on real pages in a browser, in every design. `nuxt analyze` stops at the thin
  shell and reports the same size for every route.

## Loading a page again

`app/plugins/chunk-reload.client.ts` reloads at the address the visitor is on when a script is lost or a
newer build is out.

- After a lost script it waits for the connection. It loads an address again at most once in
  `LOADED_AGAIN_FOR_MS`, and never in a browser that cannot note that it did (`loadAgainOnce`). Where it does
  not reload, it says that a part did not load.
- **A page somebody typed in stays** while it and its form are live, and says what is missing
  (`useLostPartNotice`).
- **So does a page with something under way.** Call `usePageHold().holdWhile(() => …)` in whatever would be
  lost or done twice: the checkout from the press until the order is answered and paid, a gift card
  payment, a withdrawal or form being sent, the editor's unsaved work and uploads. Everything that reloads
  by itself asks it, a withdrawn consent included.
- Reload with `loadAgainOnce`, never `reloadNuxtApp` with a `ttl`, which loops in a browser that refuses
  `sessionStorage`.
- The one reload that asks neither is another account taking the tab (`auth.md`). It is forced, cannot
  repeat and waits for nothing, since work under way would continue under the new session (the page editor,
  with a staff session of its own, loses an upload under way).
- A link opens its page as a document whenever a script of it, or of its layout or frame, is lost.
- `test/browser/failedChunk.spec.ts` and `typedText.spec.ts` hold this.

## What the server draws stays

A cached page says the same to everyone. The shopper's cart and session arrive in the browser and change
words in place. They never add or remove a line.

The delivery cost under the buy button is one line while the page is open, as tall from the first paint as
the taller of its two texts (`useProductAssurances`, `room`, `ProductAssuranceLine`).
`test/browser/deliveryLine.spec.ts` holds it.
