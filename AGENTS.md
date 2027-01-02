# AGENTS.md

Guidance for AI coding agents (Claude Code, Codex, Antigravity, OpenCode) working in this repository. It holds what
every task needs. The rest is in `.claude/rules/`.

## Project Overview

The GrooveShop storefront: a multi-tenant Nuxt 4 SSR shop (Vue 3, TypeScript) over a Django REST API. It uses Nuxt
UI v4, Pinia and `@nuxtjs/i18n` (`el` by default, plus `en`). The Vue Options API is disabled: write
`<script setup lang="ts">`.

## Definition of done: every design

A storefront change is done only when it is verified in every design: the default design,
webside's (`app/components/variants/webside/**`) and ekfyseosfyteias's
(`app/components/variants/ekfyseosfyteias/**`).

- Features, fixes, logic and admin tools reach every design.
- A design's look is protected only from accidental change: do not run `pnpm lint` (which fixes) over it, and its
  design-render snapshots catch drift. A deliberate change to it is normal work.
- See `.claude/rules/ui-and-pages.md`, "The `webside` design".

## Read before you change

Claude Code loads a rule when it reads, writes or edits a file its `paths:` match (a single-file `cat` or `head`
counts). Other agents do not load rules at all, so read the rule yourself first.

| Before you change | Read in `.claude/rules/` |
|---|---|
| A server route that calls Django | `server-routes.md` |
| Server middleware or plugins, edge cache | `server-runtime.md` |
| Logging, browser error or INP reports | `logging.md` |
| Tenant resolution, cache keys, store data | `multi-tenant.md` |
| Sign-in, sessions, allauth | `auth.md` |
| `shared/`, generated OpenAPI types | `openapi.md` |
| Sitemaps, RSS, `robots.txt` | `server-feeds.md` |
| Builder and text server code | `builder-server.md` |
| Environment variables, `nuxt.config.ts` | `environment.md` |
| Components, pages, layouts, designs | `ui-and-pages.md`, which links to the rules for cart, checkout, prices, builder editor and the rest |
| Page-builder blocks (`app/blocks/`, `shared/builder/`) | `builder-blocks.md` |
| Nuxt modules, `modules/` | `nuxt-modules.md` |
| Tests | `testing.md` |
| CI, Docker, releases | `ci-and-release.md` |

## Commands

Run from the repository root. pnpm's version is pinned in `packageManager` (`package.json`).

| Command | What it does |
|---|---|
| `pnpm dev` | Development server |
| `pnpm build && pnpm start` | Production build and server |
| `pnpm typecheck` | `nuxt typecheck`, the type gate |
| `pnpm lint:ci` | ESLint without fixing, as CI runs it (`pnpm lint` fixes) |
| `pnpm test` | All Vitest projects |
| `pnpm test:ci` | Unit and Nuxt projects with coverage |
| `pnpm build && pnpm test:browser` | Browser tests on the production build |
| `pnpm vitest run test/unit/app/utils/str.spec.ts` | One test file (`--project=unit` or `nuxt` for a project) |
| `pnpm generate:schema`, `pnpm openapi-ts`, `pnpm sync:schema` | Regenerate the API types (`openapi.md`) |
| `pnpm prepare` | Prepare Nuxt types |
| `docker build -f docker/Dockerfile .` | Build the image |
| `pnpm exec nuxt analyze` | Bundle treemap |

- The `browser` project needs `pnpm build` first, and once per Playwright version
  `pnpm exec playwright-core install chromium`.
- `pnpm typecheck` catches template errors `vue-tsc --noEmit` misses. For example, Nuxt UI types a button's
  `onClick` as returning `void`, so write `@click="() => { open = true }"`, not `@click="open = true"`.
- The analyzer reports sizes before minification, over the whole build and not one page. Use it to find what is in a
  bundle, and measure a page's bytes on the deployed files before you act.

## The API contract check

`.github/workflows/api-contract.yml` is required on `main`. It fails a pull request whose `openapi/schema.yml` or
`openapi/allauth-schema.yml` requires something the live Django (production or staging) does not serve.

- So do not require a field before Django serves it. Ship Django first, or regenerate without the new requirement
  (a field left optional, an enum value kept) and require it in a later pull request.
- The rule and how to split a change: `grooveshop-django-api/api-contract/README.md`.

## Layout

| Folder | Holds |
|---|---|
| `app/` | The Vue app: components, pages, composables, stores, plugins, middleware, layouts, utils, providers, assets, blocks |
| `server/` | Nitro: API proxy routes, middleware, plugins, utils |
| `shared/` | Auto-imported in app and server: types, constants, Zod schemas, utils, generated OpenAPI types |
| `modules/` | Local Nuxt modules: `cookies`, `purge-comments`, `font-stacks`, `text-catalogue`, `builder-blocks` |
| `runtime/` | Runtime code of the cookie control module |
| `i18n/` | `locales.ts` (`SUPPORTED_LOCALES`, `DEFAULT_LOCALE`) and the translation files per locale, some per domain |
| `openapi/` | `schema.json`, `schema.yml`, `allauth-schema.yml` |
| `scripts/` | Schema fetch and sync, build checks, SSR capture and diff, cache warm-up (each file's header says more) |

To prove a change left a design's render untouched, capture a store's SSR HTML before and after with
`scripts/capture-ssr.mjs` and diff it with `scripts/diff-ssr.mjs`. Check the captures are real pages: two "Store not
found" captures also diff to nothing.

## App

- **Pinia stores** (`app/stores/`): `auth`, `cart`, `user`, `userNotification` (the
  unseen count is in `useUserNotification`), `tenant`, `checkoutReminder` and the
  page editor's `builder*`. `tenant` holds the store's config (`multi-tenant.md`).
- **Composables** (`app/composables/`, `use[Feature].ts`). Look there first. Among them: `setups.ts` (page head and
  consent-gated trackers), `useMediaStreamImage` (the store's image host), `useAllAuth*` (auth), `useCheckout*`,
  `useCheckoutQuote` (the checkout's only pricing; nothing is priced in the app, `checkout.md`),
  `useProductFilters`, `useLoyalty` and `useLoyaltySettings`, `useCookieControl`.
- **Pages are thin shells.** Each mounts a body from `app/components/Storefront/` or a design's
  `app/components/variants/<schema>/`, through `app/utils/variantRegistry.ts` (`ui-and-pages.md`).
- **A page's working part is a section, its anchor** (`PAGE_ANCHORS`, `page-templates.md`). The page always draws
  it once. So put a feature every store must get inside an anchor, not into a template's default document: a store
  that saved its page has a fixed list of sections and would miss it.

## Conventions

- **Component order:** `<script setup lang="ts">` with types, props, composables, constants, computed, methods,
  lifecycle; then `<template>`, then `<style scoped>`. Prefer Tailwind classes. Generics are allowed
  (`generic="T extends string | number"`).
- **Names:** components PascalCase; modules camelCase after their exports; pages, layouts, middleware, plugins,
  server routes and scripts kebab-case. A block is `app/blocks/<snake_type>.block.ts`, and a spec follows its
  source. `test/unit/source-rules/file-names.spec.ts` holds the folder table and fails a file outside it.
- **Identifiers:** camelCase functions, UPPER_SNAKE_CASE constants, PascalCase types, `use[Feature]` composables,
  kebab-case events.
- **Lint:** `@nuxt/eslint` with stylistic rules and `better-tailwindcss` (`eslint.config.mjs`). A class styled by a
  component's own CSS is unknown to the plugin: add it to `no-unknown-classes`'s ignore list. Keep `leading-*`
  apart from a text size (the config says why).
- **TypeScript:** strict, with typed pages (`RouteMapI18n` for route names). Zod 4, imported from `zod`, schemas
  prefixed `z`.
- **Server routes:** Zod input, `useBackendFetch(event)`, `parseDataAs`, `return handleError(event, error)`
  (`server-routes.md`). `handleError` is always returned, and nothing follows it
  (`test/unit/source-rules/handle-error-is-returned.spec.ts`). `throw createError(...)`, never return it.
- **A page with nothing to show** throws `missingPageError(t, error.value)`, and a route middleware
  `pageError({ status: 404 })` (`app/utils/pageError.ts`), never `createError`: only a fatal error shows the store's
  error page in the browser, and on the server it is logged as a fault
  (`test/unit/source-rules/page-errors.spec.ts`).
- **SSR safety:** use `useEventListener`, not `window.addEventListener`. Guard bare `window` and `document` with
  `import.meta.client` or `onMounted`.
- **Lifecycle hooks:** Vue does not await an async hook. Clean up in `onBeforeUnmount` with `.catch()`.
- **Registering after `await` in a composable** (`useHead`, `useSeoMeta`, `useSchemaOrg`, `useApi`,
  `useAsyncData`, `watch`): it is never disposed, so the next page keeps the old tags and requests. Register before
  the first `await`, or take `const inPageScope = useSetupScope()` before it and register inside
  `inPageScope(() => ...)` (`test/unit/source-rules/registrations-after-await-are-scoped.spec.ts`).
- **Dialogs:** keep a modal's overlay. The patched dialog does not block taps outside it by itself
  (`test/unit/source-rules/modal-overlays-keep-their-overlay.spec.ts`).
- **Patched packages:** `pnpm-workspace.yaml` (`patchedDependencies`) pins `patches/`. Each patch's header says what
  it fixes, which test checks it and when to drop it. A version bump fails the install until the patch is redone.
- **Releases:** Conventional Commits; a push to `main` releases (`ci-and-release.md`).

## App fetchers

Call the app's own `/api` only through `$api`, `useApi` / `useLazyApi` and `useRequestApi` (`app/utils/api.ts`,
`app/composables/useApi.ts`). ESLint refuses a raw `$fetch`, `useFetch`, `useLazyFetch` or `useRequestFetch`.

- They send the page's locale in `X-Language`, and in the browser fetch with `cache: 'no-store'`, because a
  browser may replay a stored 404 or 410.
- A 5xx keeps the server's render out of every cache, and a 504 is not asked again.
- Mock them in tests with `mockNuxtImport`.
- Handle a failed `$api` call with `try` / `catch`, never in `onResponse*` hooks: ofetch runs them and then
  rejects, and Vue's error handler gets the rejection (`test/unit/source-rules/api-errors-are-caught.spec.ts`). A
  composable may pass hooks only on a call it returns, whose caller catches (the allauth composables).
- Use `$api` in store actions, never `useApi`. Do not `await` `useLazyApi` in `<script setup>`.
- Gate a request with `enabled` (a feature, a sign-in, a query), never `immediate: <condition>`: `immediate` skips
  only the first fetch. ESLint refuses it, except in the webside tree, which you check by hand.
- `useApi` and `useLazyApi` fetch a key once per server render. A raw `useAsyncData` must spread
  `serverRenderCachedData()` and set `dedupe: 'defer'`.
- Readers of one key pass identical options, so give a key read in several places one composable
  (`useStoreSettings`, `useAllCategories`).

## i18n

- Every string a user sees comes from `t()` or a component's `<i18n lang="yaml">` block. No Greek or English text in
  code.
- A component with an `<i18n>` block takes `t` from `useStoreI18n('<path under app/, no .vue>')`, never a bare
  `useI18n()`. The store's edited texts are then merged in, under the names the store's text editor uses
  (`test/unit/source-rules/store-i18n.spec.ts`).
- Read a translated API field with `extractTranslated(obj, field, locale)`: the page's language, else the store's
  default, else any, so nothing is blank. Use `resolveTranslated` when you need the locale it used, and
  `translationIn` for the exact one. The Django
  `translations` map stays exact, because it names the languages a page exists in (`translatedLocales`).
- Both locales have routes on every store. A store serves those in `Tenant.available_locales`, and
  `app/middleware/locale-available.global.ts` 404s a locale prefix the store does not list. The default locale has
  no prefix and is always served.

## What's new entries

A change store staff will notice ships with `whats-new/<slug>.yaml` (Greek and English, plain words, the
glossary's terms). It reaches the store admin once its release is live.

Every `feat`, `fix` and `perf` pull request declares one line in its body, which CI checks:
`What's new: whats-new/<slug>.yaml`, `What's new: in <repo>#<n>` (the entry is in another repository's pull
request) or `What's new: none`. Format and glossary:
[`docs/whats-new.md`](https://github.com/vasilistotskas/grooveshop-django-api/blob/main/docs/whats-new.md) in
grooveshop-django-api.

## Environment

Copy `.env.example` to `.env` (`environment.md` says what reads each variable). For all of them:

- No variable names a store. The platform's own store is the row flag `TenantConfig.isPlatformStorefront`
  (`multi-tenant.md`).
- Every `NUXT_PUBLIC_*` value is in every store's HTML. Never put a store's hostname, title or logo in one.
- Analytics and pixel ids, social links and the Stripe publishable key are each store's own data
  (`useTenantStore()`). There is no platform or environment fallback.
