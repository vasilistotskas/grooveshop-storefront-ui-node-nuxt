---
paths:
  - "test/**"
  - "vitest.config.mts"
  - "**/*.spec.ts"
---

# Testing

How the suite is laid out, the rules every spec follows, and the traps that
cost the most time. `vitest.config.mts` and the helpers it names are the
source of truth; each helper documents itself in its own JSDoc.

## Projects

| Project | Specs | Environment | For |
|---|---|---|---|
| `unit` | `test/unit/**/*.spec.ts` | `node` | Pure logic: `app/utils`, `shared/**`, the whole Nitro server, source rules, fixture contracts |
| `nuxt` | `test/nuxt/**/*.spec.ts` | `nuxt` (happy-dom) | Code that needs the Nuxt runtime: components, composables, stores, middleware, plugins, pages |
| `e2e` | `test/e2e/**/*.spec.ts` | `node` | A real Nitro dev server driven over HTTP |
| `browser` | `test/browser/**/*.spec.ts` | `node` | The production build in a headless Chromium: what only the real chunks, stylesheets and layout show |

- Only `*.spec.ts` runs. A file named anything else under `test/` is a helper
  or a suite module (`test/e2e/pageRenders.ts` is imported by
  `test/e2e/storefront.spec.ts`).
- A new server route that a page render calls on Django needs an answer in
  the e2e fake Django (the handler in `test/e2e/pageRenders.ts`). Without one
  every e2e page takes the route's failure path, and the cache-header
  assertions fail far from the cause (`/texts/overrides`, 2026-10-28).
- **Nuxt boots once per run, in its own build folder.** Every project sets
  `extends: false` (`defineVitestProject` does it for `nuxt`): since Vitest 5
  an inline project re-executes the config file it extends, and each
  execution booted Nuxt again. The test Nuxt builds in
  `node_modules/.cache/nuxt-test/.nuxt`, apart from `nuxt build`'s, because
  @nuxt/fonts clears `<buildDir>/cache/fonts` on every boot (nuxt/fonts#962):
  two boots on one folder died on Windows with EPERM before any test ran.
- Files run **in parallel** in `unit` and `nuxt`, with **no retries** and the
  default 5s test timeout. A test that needs a retry or a longer budget is
  wrong; find the race or the real sleep.
- `e2e` is serial (`fileParallelism: false`): Nuxt allows one dev server per
  project directory, so every e2e suite shares the single boot in
  `storefront.spec.ts`. Add a suite by adding a module there.
- **`browser` tests what is in `.output`**: run `pnpm build` after a change
  to the app, or it tests the last build. A spec starts the server and the
  browser with `startStorefront()` (`test/browser/storefront.ts`), against the
  fake Django of `test/browser/store.ts`: one store per design, at
  `<design>.localhost`, every feature on, a page per builder section
  (`sectionPath`), and a cart to anyone with a `cart-id` cookie, so the
  checkout opens (`checkoutStreetNumber.spec.ts`). What it lacks or answers wrongly fails the run (`faults`: a
  read without an answer, an error of the server's log, a 4xx or 5xx in the
  browser, a script error): put it right in `ANSWERS`. The browser reaches this machine only. Never use
  `page.route` where a real answer will do: it turns the browser's cache off.
- **`page.evaluate`, `newPage` and `close` wait without a limit in Playwright**, unlike `goto` and `waitForFunction`: a
  test that walks many pages gives each one its own (`inTime`, `test/browser/inTime.ts`), so a page that stands still is
  named. `startStorefront()` starts Chrome with `--disable-best-effort-tasks`: without it Chrome now and then stops a
  page for good while it scrolls (#887)
- **Where a spec goes** — the path mirrors the source:
  `app/utils/str.ts` → `test/unit/app/utils/str.spec.ts`,
  `shared/utils/csp.ts` → `test/unit/shared/utils/csp.spec.ts`,
  `server/api/orders/index.post.ts` → `test/unit/server/api/orders/index.post.spec.ts`,
  `app/components/Checkout/Sidebar.vue` → `test/nuxt/components/Checkout/Sidebar.spec.ts`.
  One spec per source file. Put code in `test/nuxt` only if it needs the Nuxt
  runtime; extract a pure function into `app/utils` or `shared/utils` rather
  than boot Nuxt to test arithmetic.

## Isolation (every project)

`mockReset`, `restoreMocks`, `unstubGlobals` and `unstubEnvs` are on. Before
every test, call history and implementations are reset (`vi.fn(impl)` goes
back to `impl`), spies are restored, and `vi.stubGlobal` / `vi.stubEnv` are
undone. So:

- Anything a whole file needs (`mockImplementation`, `mockReturnValue`,
  `vi.stubGlobal`, `routes(...)`) goes in `beforeEach`, never at module scope.
- A hoisted `vi.fn(() => Promise.resolve({}))` default survives the reset;
  that is how boot-safe mocks work.
- Reset module state the code keeps: `clearNuxtData(key)` for `useApi`
  caches, a fresh Pinia for direct store tests, and the tenant cache (the
  unit setup file clears it for server specs).
- Pin time for anything date-dependent: `vi.useFakeTimers({ toFake: ['Date'] })`
  + `vi.setSystemTime(...)`. An unpinned "30 days from now" failed on every
  30th of the month.

## No real sleeps

Never `await new Promise(r => setTimeout(r, N))`. Use `flushPromises()` for
resolved mocks, `vi.waitFor(() => expect(...))` for work you cannot await,
and fake timers for debounce, polling and timeouts
(`vi.useFakeTimers({ toFake: [...] })`, `await vi.advanceTimersByTimeAsync(ms)`,
`vi.useRealTimers()` in `afterEach`).

In a browser test wait for the event: the request (`waitForRequest`), the
element (`locator.waitFor`), an answer the test itself holds back and releases.
For what must NOT happen after something else did, look once the page stands
still: `atRest(page)` (`test/browser/atRest.ts`).

## What a test must do

- **Fail when the behaviour breaks.** No `toBeDefined()` / `exists()` /
  `typeof === 'function'` smoke tests, no assertions on the test's own
  literals or on a mock echoing itself, no `>= 0`, no conditional `expect`.
  A spec that re-implements the logic it claims to test tests nothing.
- **Prove new tests** by breaking the guarded source line, watching the test
  fail, and reverting — in ONE command, so no other run ever sees the
  mutated file.
- **Assert behaviour, not internals.** Query by role, accessible name, text,
  `aria-*`; drive with `setValue` / `trigger`; assert rendered output,
  emitted events, and the requests made (URL, method, body/query).
  `wrapper.vm` only for a `defineExpose` contract; a class string only when
  the class is the contract, with a comment saying why.
- **Build data from fixtures**, never partial objects cast through
  `unknown`.

## The kit

| Path | What |
|---|---|
| `test/helpers/api.ts` | `createApiMock()` for `$api` / `$fetch` / `useRequestApi`: boot-safe default, `create()`, `routes()` (exact path by default, `'/prefix/*'` for prefix), `callsTo()`; `failWith(status, data?)`, the handler that fails a route like an HTTP error |
| `test/helpers/asyncData.ts` | `createAsyncDataMock()` shaped like Nuxt's `AsyncData` |
| `test/helpers/tenant.ts` | `setTenant(overrides)` on the active Pinia's tenant store |
| `test/helpers/trees.ts` | `trees(Default, Webside)` for running one spec body over both component trees |
| `test/helpers/componentTexts.ts` | `componentTexts(source, filename)`: a component's own `<i18n>` texts formatted by vue-i18n, for its exact copy (`import source from '~/components/X.vue?raw'`) |
| `test/helpers/sourceText.ts` | the source-rule toolkit: file walks, memoised SFC/AST parsing, `classesOf`, `componentName` |
| `test/helpers/nitro/` | the server harness (below) |
| `test/helpers/e2e.ts` | dev-server boot, fake Django, `requestWithHost` |
| `test/fixtures/*.ts` | `makeProduct`, `makeCart`, `makeCartItem`, `makePayWay`, `makeCountry`, `makeOrder`, `makeContentPage`, `makeBuilderDocumentRow`, `makeBuilderDocumentInvalidError` + `makeBuilderProblem` (Django's refusal of a builder document), `makeBlogComment`, `makeBlogCategory`, `makeSubscriptionTopic`, `makeUserSubscription`, `makeUserDetails`, `validTenantConfig`, … |
| `test/fixtures/allauth.ts` | allauth replies: `makeSessionResponse`, `makePendingFlowResponse(id)`, `makeBadResponse(...errors)`, `makeAllAuthConfig`, and `asProxiedError(body)` — a body as the app's `$fetch` throws it |

Every fixture factory's defaults are parsed against its Zod schema (the
generated one, from Django's document or allauth's) in
`test/unit/fixtures/*.spec.ts`, through `problems()` from
`test/unit/fixtures/strictSchema.ts`: it makes EVERY nested object strict,
where `schema.strict()` closes only the top level. A schema change fails
there in milliseconds, naming the field. Add a factory the same way instead
of hand-building a payload in a second spec.

## `nuxt` project traps

- **Auto-imports are real imports here.** Mock them with `mockNuxtImport`
  (module scope, once per name per file — it is a macro turned into a hoisted
  `vi.mock`; per-test behaviour through `vi.hoisted` mocks). `vi.stubGlobal`
  and `vi.mock('#app')` do not reach auto-imports; they silently mock nothing.
- **App code fetches through `$api` / `useApi` / `useLazyApi` /
  `useRequestApi`.** `useApi` transports through Nuxt's `$fetch`, so a spec
  whose `useApi` answers come from the api mock mocks `$fetch` too:
  ```ts
  const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
  mockNuxtImport('$api', () => api)
  mockNuxtImport('$fetch', () => api)
  ```
  **Mocking `$fetch` shadows every `registerEndpoint` in the file** — pick one
  mechanism per spec. (That trap once left four design-render snapshots
  pinning empty output.)
- **`clearNuxtData()` with no key only clears keys that already have a
  payload entry.** A request still in flight survives it, and a
  `dedupe: 'defer'` reader then joins the stale promise. Clear by key
  (`clearNuxtData(['store-settings', ...])`) when a spec changes what an
  endpoint serves between renders.
- **`mountSuspended(C, { route: false })`** unless the test reads the route;
  the first mount per file is paid by `test/fixtures/setup/nuxt.ts`, which
  also unmounts every wrapper after each test (`enableAutoUnmount`) and
  lets the app boot's deferred loads (`plugins/setup.ts`: sessions,
  authenticators, notifications) run before the first test — a spec that
  counts calls to those mocks would otherwise count the boot's too.
- **Call composables before the first `await`** in an async `setup`.
- **Replace a lazy child by mocking its module.** Nuxt compiles
  `<LazyUserNotificationsBell>` into a direct `defineAsyncComponent` import
  (Nuxt's components loader), so a `global.stubs` key named
  `LazyUserNotificationsBell` matches nothing. A plain `UserNotificationsBell`
  key only matches once the REAL module has loaded, and a load still in
  flight when the test ends fails on a torn-down environment
  (`EnvironmentTeardownError`, often only under the slower coverage run).
  Mock the file instead —
  `vi.mock('~/components/User/NotificationsBell.vue', () => ({ default: Stub }))`
  (one per tree) — and `vi.waitFor` the async wrapper when the test asserts
  on the stub. A `.client.vue` stub must render an element, not `null`.
- **Router mocks need the full surface** (`beforeResolve`, `onError`,
  `isReady`, `resolve`, …) or app initialisation breaks.
- **So does a `useUserSession` mock** — `loggedIn`, `user`, `session`,
  `ready`, `error`, `fetch`, `clear`. The auth plugin reads it while the app boots,
  and a partial one stops the boot before i18n installs: every mount then
  fails with vue-i18n's misleading "Need to install with `app.use`".
- **A real navigation loads the page component.** vue-router resolves a
  route's lazy component before the navigation settles, so a spec that
  `router.replace`s onto a heavy page pays that page's whole transform —
  enough to blow the 5s budget under the full parallel run. When only the
  route matters, `vi.mock` the page module with an empty component. The first
  navigation of a file also loads the page's LAYOUT (`layouts/default.vue`: the
  header, the funding banner, `ImgWithFallback`, and through Nuxt UI the whole
  reka-ui barrel, ~600 modules transformed cold, 0.7 to 1.8 s): the shared setup
  (`test/fixtures/setup/nuxt.ts`) stubs the default layout for every spec, so a
  `vi.waitFor` (default 1 s) on a navigation no longer fails whenever the machine
  is busy (`Account/Login/Form.spec.ts`, 2026-11-03). A spec that tests the
  layout calls `vi.unmock('~/layouts/default.vue')` (`design-render.spec.ts`).
- **`vi.waitFor` counts the clock, not the work.** Past its second it fails
  with the last answer it had, without looking again, so one long pause of the
  worker fails a test whose page did all it should, a full garbage collection
  of a large heap for one (`Builder/Editor.spec.ts`, 2026-12-25: the address
  was right 6 ms after the wait gave up). Wait for the event where there is
  one: the address after a click through the router's `afterEach` (`navigated`
  in that spec).
- **What a test mounted goes with the test.** `Builder/Editor.spec.ts` kept the
  editors it had mounted, over 1 GB by its end (#1027). What held them:
  happy-dom's console, which keeps every error with the elements on its stack
  (the shared setup empties it); a `document` listener of the app that kept
  every field typed in (`typedHere`); and notices left in `useToast()`, whose
  timers each later toaster started again (`useToast().clear()` before each
  test). Measure what is KEPT, with a forced collection: `NODE_OPTIONS=--expose-gc`,
  then `gc()` and `process.memoryUsage().heapUsed` in a `beforeEach`. Without
  `gc()` that figure is mostly garbage, the more so as pnpm gives every script
  an 11 GB heap (`nodeOptions` in `pnpm-workspace.yaml`).
- **Answer `$api` the way ofetch does**: resolve with the body, or reject
  through `failWith(status, data)`. Never call `options.onResponse*` from a
  route handler — components, pages and composables take no response hooks
  on a call they await (`test/unit/source-rules/api-errors-are-caught.spec.ts`).
- **i18n returns real Greek.** For exact copy assert
  `useNuxtApp().$i18n.t('key', params)` rather than hardcoding the string;
  a component's own `<i18n>` block is not on `$i18n`, so its copy comes from
  `componentTexts`, and the page builder's names from `app/builder/labels/<locale>.json`.

## `unit` project: the server harness

The unit project resolves auto-imports the way the Nitro build does
(`vitest.config.mts`): source under `server/`, `shared/` and `app/utils/` gets
the real h3, `server/utils`, `shared` and `app/utils` exports. Nitro's runtime
and module helpers, which cannot load outside a build, resolve to the typed
shim in `test/helpers/nitro/runtime.ts`; `test/helpers/nitro/imports.ts` is
the one list of names it provides. Test files are never transformed — they
import what they use.

- A `nuxt/server` util gets the portable event a route would: `createRequestEvent(req)`.
  `createTestEvent(req)` is h3's event, for plugin hooks and cache keys.
  Both carry `context.tenantHost` and evlog's `context.log`, as the
  middleware and the evlog plugin leave them. `localFetch` is the spy behind
  `nuxt/server`'s `serverFetch`. `asH3Handler` is the harness's one typing
  bridge, mirroring Nitro 2's (`server/utils/cachedRoute.ts`).
- Drive a route with `callRoute(handler, { url, method, headers, body, route })`:
  real h3 app and router, real params, status, headers and error mapping.
- Mock only boundaries: the backend (`backend.reply(...)`, the spy behind the
  real ofetch `$fetch` / `useBackendFetch`), `getTenantConfig` via
  `vi.mock('~~/server/utils/tenant')`, Redis, time. Keep `parseDataAs`, the
  generated schemas, `tenantCacheKey`, `createHeaders`, `handleError` and every
  h3 helper real.
- A cached handler runs on Nitro's varies-only event, as in production:
  reading a header that is not in `varies` fails in the test too.
- `test/unit/server/cached-handlers.spec.ts` holds the cache-key contract for
  every `defineCachedRoute` route (two hosts, two locales, a spoofed
  `X-Forwarded-Host`). A new cached route is covered automatically; do not add
  per-route "two tenants differ" copies.
- A `ReferenceError` in a server spec means a module added an auto-import the
  shim does not provide: add it to `imports.ts` and `runtime.ts`, mirroring
  the real implementation.

## The webside design

A component whose default and `variants/webside` copies share their logic
gets one spec body run over both, via `describe.each(trees(Default, Webside))`;
genuine differences are named with `it.runIf(tree === …)`. When the default is
rewritten for real, fork its body into a default-only suite and keep the
webside row. `test/nuxt/variants/webside/design-render.spec.ts` pins the
design's markup; its snapshots change only when webside's design is meant to
change.

## The accessibility check

`test/browser/accessibility.ts` runs axe (WCAG 2.2 A and AA), in a spec file per
design (`accessibility.<design>.spec.ts`: CI spreads files over its runners), over every
section of each design's catalogue, filled from its preset
(`test/helpers/filledNode.ts`), and over the header, the phone menu and the
footer, light and dark, desktop and phone.

- A new block is covered without a change here. It fails when it draws nothing:
  give it what it needs to show in `FILL` (`store.ts`), as a merchant would.
- The product filters and the product picture viewer are checked open, on a wide and on a narrow screen, and the pages no section draws
  (`SHOPPER_PAGES`: the cart, the checkout, the order's confirmation, every page of the account, and the lists
  again with something in them) as a signed-in shopper has them (`signIn`, `accountStore.ts`), whole page, one test
  each, and the sign-in and the new password of a reset link as a guest (`GUEST_PAGES`): all held to every rule. A
  state a shopper makes (a typed password) is made in `wrongIn`.
- Each of these pages names what it shows once what it asked for has come (`shows`, a type error without it): the
  scan waits for that, since it reads only what is drawn. A new state gets its data in the store first.
- axe leaves a text over a gradient undecided, so a colour that has to read on one needs a test of its own (webside's
  loyalty hero).
- `test/unit/source-rules/controls-are-named.spec.ts` holds the names on every page: an icon alone has an
  `aria-label`, and a name of its own keeps the words the control shows. A control beside another needs a 24px
  target: the slider's handle has it in the theme (`app.config.ts`), drawn as before.
- A finding is fixed, not listed. `knownFindings.ts` holds what was there
  already, each entry with its issue; an entry that no longer occurs fails, so
  the fix deletes it.
- axe leaves the contrast of a text undecided over a gradient, a picture or
  another element, and that passes (8 of the 9 texts of the default design's
  `hero_banner`). The snapshot pins how many each section has, so a change that
  takes a text out of the check shows: `pnpm test:browser -u`, and look at the
  text itself before you accept the number.
- Each section is drawn once, with its default preset: its other looks, layouts
  and surfaces are not checked. The colours a store picks are the theme's
  contrast rules' (`shared/builder/documentRoots.ts`); the check draws each
  design's defaults.

## The failed-script check

`test/browser/failedChunk.spec.ts` drops each script the app starts from, and a
section's, twice, in every design: the page the server drew stays, at its
address (`startup-guard.client.ts`, `chunk-reload.client.ts`,
`useChunkFailureBoundary`). It finds the scripts through the build's manifest
(`chunkOf`), never by a file name. A link whose page lost a script, its layout's or
its body's, opens that page as a document each time, also in a browser that keeps nothing.

`test/browser/typedText.spec.ts` does the same to a page somebody has typed in, in
every design: what they typed stays once the page and its form are live, whichever
script is missing, and they are told that a part did not load
(`useLostPartNotice`). A page that could not start, or whose form is what was lost,
loads again, once the connection is back if it was gone, and never in a browser that cannot
note that it did (`loadAgainOnce`). The notice ends with the page it was about, and the next page
is never an empty one because the layout or the frame it would stand in is what was lost. A test of a lost script holds a second one back until the first has
failed: on a fast line everything is live before the loss is told, and a wrong rule passes.

## The late-answer check

`test/browser/lateAnswers.spec.ts` holds the answer to a request back while the
shopper signs in, signs out or changes account, in every design, then lets it
come: the browser stays with whoever the shopper chose last. A new route that
writes the session gets its call in `CHANGES`, and its Django path in `HELD`.

## The counted-sign-up check

`test/browser/signupCounted.spec.ts` signs up in every design with stand-ins for
Meta's and TikTok's scripts, loads the page again before the code (or enters it
in another tab): one event each, Meta's under the id Django gave.

## The failing-section check

`test/browser/failingSection.spec.ts` makes a section throw, on the server in
setup, after an await and while it draws, and in the browser as it hydrates:
the rest of the page stays, and what the server drew without it is logged and
reaches no cache. A click on it that fails leaves the section where it is. The
server loads the faulty section in place of the build's
(`startStorefront({ preload })`, `faultySection.mjs`), so the app holds no code
for the test.

## Source rules

`test/unit/source-rules/` holds invariants that are properties of the source
(a class pairing, a banned wrapper, component wiring), built on
`test/helpers/sourceText.ts`. Prefer an ESLint rule when the invariant is a
syntax pattern (`eslint.config.mjs` already bans `LazyUDropdownMenu`, an
un-awaited `useBuilderPage` or `useBuilderSections`, and page macros in components). A rule that
inspects a finite set of sites needs a canary asserting it still matches at
least N of them, so it cannot go blind silently.

## Commands

- One file: `pnpm vitest run test/unit/app/utils/str.spec.ts`
- One project: `pnpm vitest run --project=unit` (or `nuxt`)
- CI's run: `pnpm test:ci` (unit + nuxt with coverage), split over runners
  with `--shard` and put together with `--merge-reports`
  (`.claude/rules/ci-and-release.md`); e2e: `pnpm test:e2e`
- The browser project: `pnpm build && pnpm test:browser`, after
  `pnpm exec playwright-core install chromium` once per
  Playwright version
- Coverage floors (`coverage.thresholds` in vitest.config.mts) are measured
  on that whole unit + nuxt run, so a subset run with `--coverage` reports
  them as failed by design. Raise a floor when coverage rises; never lower
  one to make a run pass.
- Lint: `test/**` is linted (`@vitest/eslint-plugin` recommended, in
  `eslint.config.mjs`). An assertion helper is named `expect…` so
  `vitest/expect-expect` sees the test assert.
- Types: `pnpm typecheck` checks every spec, each in the Nuxt type context
  of the code it tests (the root tsconfig references all four):
  `test/nuxt`, `test/e2e`, `test/browser` and `test/unit/{app,shared,openapi,fixtures,
  source-rules,scripts,modules}` in the app context (`typescript.appTsConfig` in
  `nuxt.config.ts`); `test/unit/server` and `test/helpers/nitro` in the
  server context (`typescript.serverTsConfig`). A new spec directory goes
  into one of those lists, or it is not type-checked.
