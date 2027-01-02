---
paths:
  - "test/**"
  - "vitest.config.mts"
  - "**/*.spec.ts"
---

# Testing

Read this before you write or change a spec, a test helper or `vitest.config.mts`. It says where a spec
goes, what every spec must do, and the traps of each Vitest project. Each helper documents itself in its
JSDoc.

## Commands

Run them from the repository root.

| Task | Command |
|---|---|
| One file | `pnpm vitest run test/unit/app/utils/str.spec.ts` |
| One project | `pnpm vitest run --project=unit` (or `nuxt`) |
| What CI runs (unit and nuxt, with coverage) | `pnpm test:ci` |
| The real dev server | `pnpm test:e2e` |
| The production build in a browser | `pnpm build && pnpm test:browser` |

- The browser project needs `pnpm exec playwright-core install chromium` once per Playwright version.
- CI splits `test:ci` over runners with `--shard` and joins the reports with `--merge-reports`
  (`.claude/rules/ci-and-release.md`).
- Coverage floors (`coverage.thresholds` in `vitest.config.mts`) are measured on the whole run. A subset
  run with `--coverage` reports them as failed. Raise a floor when coverage rises. Never lower one to make
  a run pass.
- `pnpm lint:ci` covers `test/**` with the Vitest plugin's rules. Name an assertion helper `expect…`, so
  the lint sees that the test asserts.
- `pnpm typecheck` checks a spec only if its folder is in a Nuxt type context. Add a new spec folder to
  `typescript.appTsConfig` in `nuxt.config.ts`, or to `serverTsConfig` for server code.

## Projects

| Project | Specs | Environment | For |
|---|---|---|---|
| `unit` | `test/unit/**/*.spec.ts` | `node` | Pure logic, the whole Nitro server, source rules, fixture contracts |
| `nuxt` | `test/nuxt/**/*.spec.ts` | `nuxt` (happy-dom) | Code that needs Nuxt: components, composables, stores, middleware, plugins, pages |
| `e2e` | `test/e2e/**/*.spec.ts` | `node` | A real Nitro dev server driven over HTTP |
| `browser` | `test/browser/**/*.spec.ts` | `node` | The production build in headless Chromium: real chunks, stylesheets and layout |

- Only `*.spec.ts` runs. Any other file under `test/` is a helper or a suite module.
- `unit` and `nuxt` run files in parallel, with no retries and the default 5 s timeout. A test that needs
  a retry or more time has a race or a real sleep. Find it.
- The path of a spec mirrors its source, one spec per source file:
  `app/utils/str.ts` is tested by `test/unit/app/utils/str.spec.ts`, and
  `app/components/Checkout/Sidebar.vue` by `test/nuxt/components/Checkout/Sidebar.spec.ts`.
- Put a test in `test/nuxt` only if it needs the Nuxt runtime. Extract a pure function into `app/utils` or
  `shared/utils` rather than boot Nuxt to test it.
- The test Nuxt builds in `node_modules/.cache/nuxt-test/.nuxt`, apart from `nuxt build`. Keep it so:
  `@nuxt/fonts` clears a cache in the build folder on every boot, so two boots on one folder fail.
- Every project sets `extends: false` (`defineVitestProject` does it for `nuxt`). An inline project that
  extends the config runs the config file again, and so boots Nuxt again.

## What every spec does

- **Fails when the behaviour breaks.** No `toBeDefined()` or `exists()` smoke tests, no assertion on the
  test's own literals or on a mock's echo, no `>= 0`, no conditional `expect`, no copy of the logic
  under test.
- **Is proven.** Break the guarded source line, watch the test fail and revert, in ONE command, so no
  other run sees the broken file.
- **Asserts behaviour.** Query by role, accessible name, text or `aria-*`. Assert the rendered output, the
  emitted events and the requests made (URL, method, body, query). Use `wrapper.vm` only for a
  `defineExpose` contract. Assert a class only when the class is the contract, and say why in a comment.
- **Builds data from the fixtures**, never from partial objects cast through `unknown`.

## Isolation and time

`mockReset`, `restoreMocks`, `unstubGlobals` and `unstubEnvs` are on in every project. Before each test,
mocks return to their first implementation, spies are restored and stubs are undone.

- Put what a whole file needs (`mockImplementation`, `vi.stubGlobal`, `routes(...)`) in `beforeEach`, never
  at module scope.
- A hoisted `vi.fn(() => Promise.resolve({}))` survives the reset. That is how boot-safe mocks work.
- Reset the state the code keeps: `clearNuxtData(key)` for `useApi`, a fresh Pinia for a direct store
  test. The unit setup clears the tenant cache for server specs.
- Pin the clock for anything that depends on a date
  (`vi.useFakeTimers({ toFake: ['Date'] })` and `vi.setSystemTime()`), or it fails on some days.
- Never sleep for real. Use `flushPromises()` for resolved mocks, `vi.waitFor()` for work you cannot
  await, and fake timers for debounce, polling and timeouts
  (`vi.useFakeTimers({ toFake: [...] })`, `await vi.advanceTimersByTimeAsync(ms)`), with `vi.useRealTimers()`
  in `afterEach`.
- In a browser test wait for the event: `waitForRequest`, `locator.waitFor`, or an answer the test holds
  back and releases. For what must NOT happen, look once the page is still: `atRest(page)`
  (`test/browser/atRest.ts`).

## The kit

| Path | What it gives |
|---|---|
| `test/helpers/api.ts` | `createApiMock()` for `$api`, `$fetch` and `useRequestApi`, and `failWith(status, data?)` |
| `test/helpers/asyncData.ts` | `createAsyncDataMock()`, shaped like Nuxt's `AsyncData` |
| `test/helpers/tenant.ts` | `setTenant`, `setTenantFeatures`, `setTenantPreferences` |
| `test/helpers/trees.ts` | `trees(Default, Webside)`: one spec body over both component trees |
| `test/helpers/componentTexts.ts` | A component's own `<i18n>` texts, formatted by vue-i18n |
| `test/helpers/sourceText.ts` | The toolkit of the source rules |
| `test/helpers/nitro/` | The server harness, below |
| `test/helpers/e2e.ts` | Dev server boot, fake Django, `requestWithHost` |
| `test/fixtures/*.ts` | `makeProduct`, `makeCart`, `makeOrder` and more; `validTenantConfig` |
| `test/fixtures/allauth.ts` | allauth replies, and `asProxiedError(body)`, an error as the app's `$fetch` throws it |

Each fixture's defaults are parsed against its Zod schema in `test/unit/fixtures/*.spec.ts`. The check is
`problems()` of `strictSchema.ts`, which makes every nested object strict, so a schema change fails there
and names the field. Add a factory the same way instead of writing a payload by hand in a second spec.

## `nuxt` project

### Mocks

- Auto-imports are real imports here. Mock them with `mockNuxtImport`, at module scope, once per name per
  file, with per-test behaviour through `vi.hoisted`. `vi.stubGlobal` and `vi.mock('#app')` do not reach
  them and mock nothing.
- The app fetches through `$api`, `useApi`, `useLazyApi` and `useRequestApi`, and `useApi` travels on
  `$fetch`. So mock both:

  ```ts
  const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
  mockNuxtImport('$api', () => api)
  mockNuxtImport('$fetch', () => api)
  ```

- Mocking `$fetch` hides every `registerEndpoint` in the file. Use one of the two per spec.
- Answer `$api` as ofetch does: resolve with the body, or reject with `failWith()`. Never call
  `options.onResponse*` from a handler, because the app takes no response hooks on a call it awaits
  (`test/unit/source-rules/api-errors-are-caught.spec.ts`).
- A router mock needs the full surface (`beforeResolve`, `onError`, `isReady`, `resolve` and so on), or the
  app fails to start.
- A `useUserSession` mock needs `loggedIn`, `user`, `session`, `ready`, `error`, `fetch` and `clear`. A partial
  one stops the boot before i18n, and every mount fails with vue-i18n's "Need to install with `app.use`".
- Replace a lazy child by mocking its module. Nuxt compiles `<LazyUserNotificationsBell>` into a direct
  async import, so a `global.stubs` key of that name matches nothing:
  `vi.mock('~/components/User/NotificationsBell.vue', () => ({ default: Stub }))`, one per tree.
  Then `vi.waitFor` the async wrapper. A plain `UserNotificationsBell` stub key matches only once the real
  module has loaded, and a load still in flight at the end of a test fails with `EnvironmentTeardownError`. A `.client.vue` stub must render an element, not `null`.

### Mounting and data

- Use `mountSuspended(C, { route: false })` unless the test reads the route.
- Call composables before the first `await` in an async `setup`.
- `clearNuxtData()` without a key clears only keys that already have a payload. A request still in flight
  survives it, and the next reader joins the old promise. Clear by key when a spec changes what an
  endpoint serves between renders.
- For exact copy assert `useNuxtApp().$i18n.t('key', params)`: i18n returns real Greek. A component's own
  `<i18n>` texts are not on `$i18n`, so use `componentTexts`. The page builder's names are in
  `app/builder/labels/<locale>.json`.

### What the setup file does

`test/fixtures/setup/nuxt.ts` runs for every spec of this project.

- It unmounts every wrapper after each test.
- It mounts once in a hook, so the first test does not pay for the app's transform.
- It lets the boot's deferred loads (sessions, notifications) finish before the first test, so a spec
  that counts calls does not count the boot's.
- It stubs the default layout, which is slow to load. A spec that tests the layout calls
  `vi.unmock('~/layouts/default.vue')`.
- It fails a test that opens a dialog with no title or no description.

### Slow or leaking tests

- A real navigation loads the page component, and the transform of a heavy page can use up the 5 s
  budget. When only the route matters, mock the page module with an empty component.
- `vi.waitFor` counts the clock, not the work: after 1 s it fails with the last answer, even if the worker
  was only paused. Wait for an event where there is one. `navigated()` in `Builder/Editor.spec.ts` waits
  for the router's `afterEach`.
- What a test mounted must go with the test. Things that keep a mounted editor alive: happy-dom's console
  (the setup empties it), a `document` listener that keeps what was typed, and notices left in
  `useToast()` (call `useToast().clear()` before each test).
- To measure what is kept, run with `NODE_OPTIONS=--expose-gc` and call `gc()` before you read
  `process.memoryUsage().heapUsed`. Without it the figure is mostly garbage.

## `unit` project: the server harness

The unit project resolves auto-imports as the Nitro build does, so code under `server/`, `shared/` and
`app/utils/` gets the real h3, `server/utils`, `shared` and `app/utils` exports. Nitro's runtime and the
module helpers cannot load outside a build, so they resolve to `test/helpers/nitro/runtime.ts`. Test
files are not transformed: they import what they use.

| You need | Use |
|---|---|
| To run a route with real params, status, headers and error mapping | `callRoute(handler, { url, method, headers, body, route })` |
| The event a `nuxt/server` util gets | `createRequestEvent(req)` |
| h3's event, for plugin hooks and cache keys | `createTestEvent(req)` |
| To answer Django | `backend.reply(...)`, behind the real `$fetch` and `useBackendFetch` |
| To answer a tenant lookup | `vi.mock('~~/server/utils/tenant')` |
| To answer `serverFetch` of `nuxt/server` | the `localFetch` spy |

- Mock only boundaries: Django, the tenant lookup, Redis and time. Keep `parseDataAs`, the generated
  schemas, `tenantCacheKey`, `createHeaders`, `handleError` and h3 real.
- A cached handler gets an event with only the headers it `varies` on, as in production, so reading
  another header fails in the test too.
- `test/unit/server/cached-handlers.spec.ts` holds the cache key of every `defineCachedRoute` route to the
  host and the locale. A new route is covered. Do not add a "two tenants differ" test per route.
- A `ReferenceError` in a server spec means a module added an auto-import that the shim lacks. Add the
  name to `imports.ts` and `runtime.ts`, like the real implementation.

## `e2e` project

- It runs one suite at a time: Nuxt allows one dev server per project folder. Every suite shares the boot
  in `test/e2e/storefront.spec.ts`. Add a suite as a module there.
- One fake Django answers them all. Each suite has its own handler, and `pageRenderUpstream`
  (`test/e2e/pageRenders.ts`) answers the rest.
- A new server route that a page render calls on Django needs an answer there. Without it every page takes
  the route's failure path, and the cache-header assertions fail far from the cause.

## `browser` project

- It tests what is in `.output`. Run `pnpm build` after a change to the app.
- `startStorefront()` (`test/browser/storefront.ts`) starts the server and Chromium against the fake Django
  of `store.ts`: one store per design at `<design>.localhost`, every feature on, one page per builder
  section (`sectionPath`). A visitor with a `cart-id` cookie has a cart, so the checkout opens.
- A missing answer, a server error, a failed request or a script error fails the run (`faults`). Put it
  right in `ANSWERS` (`store.ts`).
- The browser reaches this machine only. Do not use `page.route` where a real answer will do, because it
  turns the browser's cache off.
- `page.evaluate`, `newPage` and `close` have no time limit in Playwright. A test that walks many pages
  wraps each in `inTime()` (`test/browser/inTime.ts`), so a stuck page is named.
- `startStorefront()` starts Chrome with `--disable-best-effort-tasks`. Without it Chrome can stop a page
  for good while it scrolls.

## Browser checks

### Accessibility

`test/browser/accessibility.ts` runs axe (WCAG 2.2 A and AA), one spec file per design, light and dark,
desktop and phone. It covers:

- every section of the design's catalogue, filled from its preset, and each look of `DRESSED`;
- the pages that need a product, a category or the blog, and each starting design of a new page;
- the header, the phone menu, the footer, the product filters and the picture viewer;
- the shopper's pages (`SHOPPER_PAGES`) signed in, and the sign-in pages as a guest (`GUEST_PAGES`);
- high contrast, in the designs that offer it.

Working with it:

- A new block is covered with no change. It fails when the block draws nothing: give it what it needs in
  `FILL` (`test/browser/store.ts`).
- A look or layout that the library does not show gets an entry in `DRESSED`.
- A shopper page names what it shows once its data has come (`shows`), because the scan reads only what
  is drawn. Give the fake store the data first. Make a state the shopper creates, such as a typed
  password, in `wrongIn`.
- A control beside another needs a 24 px target. The slider's handle gets it in the theme
  (`app.config.ts`).
- The check draws each design's default colours. The colours a store picks are held by the theme's
  contrast rules (`shared/builder/documentRoots.ts`).
- Fix a finding rather than list it. `knownFindings.ts` holds listed ones, each with its issue, and an
  entry that no longer occurs fails the run.
- axe cannot judge a text over a gradient or a picture, and that passes. A snapshot pins how many each
  section has. If the number changes, look at the text before you accept it with `pnpm test:browser -u`.
  A colour that must read on a gradient needs a test of its own.
- A control that shows an icon alone has an `aria-label`, and a name of its own keeps the words the
  control shows. `test/unit/source-rules/controls-are-named.spec.ts` holds both on every page.

### Other checks

| Spec | Proves | When you add |
|---|---|---|
| `failedChunk.spec.ts` | A script that fails to load leaves the server's page, at its address, in every design. A link to a page that lost a script opens it as a document | nothing: scripts come from the build manifest (`chunkOf`) |
| `typedText.spec.ts` | What a visitor typed stays when a script is lost, and they are told | nothing |
| `lateAnswers.spec.ts` | A late answer never undoes a sign-in, sign-out or account change | a route that writes the session: add its call to `CHANGES` and its Django path to `HELD` |
| `signupCounted.spec.ts` | A sign-up sends Meta and TikTok one event each, also after a reload | nothing |
| `failingSection.spec.ts` | A section that throws leaves the rest of the page, is logged and is not cached | nothing |

- `failingSection.spec.ts` makes a section fail without code for it in the app: its server loads
  `faultySection.mjs` (`startStorefront({ preload })`) in place of the build's section.
- A test of a lost script holds a second script back until the first has failed. On a fast machine the
  page is live before the loss is reported, and a wrong rule passes.

## The webside design

- A component whose default and `variants/webside` copies share their logic gets one spec body:
  `describe.each(trees(Default, Webside))`. Name a real difference with `it.runIf(tree === …)`.
- When the default is rewritten, move its body to a default-only spec and keep the webside row.
- `test/nuxt/variants/webside/design-render.spec.ts` pins the design's markup. Its snapshots change only
  when webside's design is meant to change.

## Source rules

`test/unit/source-rules/` holds rules about the source itself, such as a class pairing or how a component
is wired, built on `test/helpers/sourceText.ts`.

- Prefer an ESLint rule for a syntax pattern. `eslint.config.mjs` already bans `LazyUDropdownMenu`, an
  un-awaited `useBuilderPage` or `useBuilderSections`, and page macros in components.
- A rule that inspects a fixed set of places asserts that it still matches at least N of them. Else it can
  go blind silently.
