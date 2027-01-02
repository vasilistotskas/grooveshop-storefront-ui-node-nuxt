---
paths:
  - "nuxt.config.ts"
  - "modules/**"
---

# Nuxt modules

Read this before you change the `modules` array of `nuxt.config.ts` or a local module in `modules/`. The
page builder's blocks and elements are in `builder-blocks.md`.

## Active modules

In the order of the `modules` array.

| Module | Does | Notes |
|---|---|---|
| `evlog/nuxt` | Structured logging, with the `log` auto-import on client and server | `logging.md` |
| `@comark/vue` | Markdown that renders as it streams in, for the chat answers' `<Markdown>` (`Chat/Panel.vue`, `Chrome/AssistantPanel.vue`) | Its Nuxt module is `@comark/vue/nuxt`; `@comark/nuxt` is deprecated. Blog, CMS and builder rich text are sanitised HTML, not Markdown |
| `@nuxt/image` | Image optimisation, IPX and the `mediaStream` provider | |
| `@nuxt/ui` | Component library, with experimental component detection | |
| `@nuxt/eslint` | ESLint with the checker | |
| `@nuxt/scripts` | Third-party scripts (Stripe registry) | |
| `@nuxt/fonts` | Font optimisation | |
| `@nuxt/icon` | Icons | Below |
| `@nuxtjs/i18n` | Translation, typed pages | `detectBrowserLanguage: false`: `/` serves the store's default locale and a visitor changes it with the switcher (`test/unit/source-rules/no-browser-detection.spec.ts`) |
| `@nuxtjs/seo` | Robots, sitemap, Schema.org, link checker, site config, AI Ready | Below |
| `@pinia/nuxt` | Pinia | |
| `@vueuse/nuxt` | VueUse; device detection from the user agent on the server | |
| `nuxt-auth-utils` | Session management | |

`@nuxt/test-utils/module` is added only when `NODE_ENV` is `test`, and `@nuxt/a11y` (accessibility audit)
only when it is `development`.

### Icons

- The server bundle holds the JSON of the installed icon collections. The client bundle is scanned from the
  source and has a hard size limit (`icon` in `nuxt.config.ts`).
- **Never write a full `i-lucide-…` name in `app/**` or `shared/**` only to list it.** The scan puts it in the
  bundle every page loads.

### AI Ready

`@nuxtjs/seo` installs it, configured under `aiReady`. It serves `/llms.txt` and `/<route>.md` on demand.

- Off: `llmsFullTxt` and `sitemapMd` (empty without a page store), `database` (so no `drizzle-orm`),
  `autoI18n` (it would link locales a store does not serve), `agentSkills`, `runtimeSync` and `cron`.
- `contentNegotiation: false`: `server/middleware/0.markdown-negotiation.ts` answers
  `Accept: text/markdown`, which the module cannot do on cached routes.
- `contentSignal: false`, and `mdreamOptions.tailwind: false`, which would turn utility classes into Markdown.
- `skewProtection: false` turns off the other module `@nuxtjs/seo` installs.
- `robots` is configured explicitly, with `botDetection: false`: nothing reads `useBotDetection`, and it
  would put a second VueUse in the client entry.

## Local modules

### `cookies.ts`: cookie consent

GDPR categories: necessary, functionality, ad, analytics, personalization.

- The app reads the options from `#build/cookie-control-options`, the server from the Nitro virtual module
  `#cookie-control-options` (typed by `shared/cookieControlOptions.d.ts`; `vitest.config.mts` aliases it to a
  small banner).
- On both sides a saved decision is current only while it names every category
  (`isConsentCurrent`, `runtime/cookies/methods.ts`).

### `purge-comments.ts`

Removes HTML comments in production.

### `font-stacks.ts`

Compiles each selectable font stack into the global CSS as `--font-stack-<key>`, where `@nuxt/fonts` adds its
metric-matched fallback faces. Store tokens point at it (`fontStackValue`), and
`server/plugins/tenant-fonts.ts` drops the `@font-face` rules of families the store does not set.

### `text-catalogue/`: every editable text

On every build and dev start it collects each `<i18n lang="yaml">` block of `app/**` (namespace
`components/…`) and the global locale files (`global`), with defaults per locale, placeholders
(`shared/utils/messageShape.ts`) and locks (`shared/constants/lockedTexts.ts`).

- The result is the Nitro virtual module `#text-catalogue`, in the server bundle only.
- `GET /api/texts/catalogue` serves it and `POST /api/texts/validate` checks a store's text for Django's text
  editor. Both are public and need no store (bypassed in `0.tenant.ts`). Both take an optional `schema`.
- The global locale files are listed in `i18n/locales.ts` (`LOCALE_FILES`), which `nuxt.config.ts` shares.

**A store sees only the texts its own storefront renders.** `reachability.ts` walks every component
reference from these roots, into one view per design schema plus `default`.

- The registries in `app/utils/variantRegistry.ts` and `componentRegistry.ts`: `page:<key>@<schema>`,
  `chrome:<slot>@<schema>`, `part:<key>@<schema>` with `partDefaults`, design layouts, `<type>@<schema>`
  sections and `elementRegistry`, whose elements every design draws. The Volt design layouts (`designLayouts`,
  today `auth-split`) are left out of the view of a store with its own design. The `default` view keeps them.
- Every component a plugin under `app/plugins/` imports, since a plugin runs in every store.
- References are template tags, `resolveComponent`, `.vue` imports and Nuxt's naming from the `components`
  option (so the `Webside` prefix counts).
- **A tag, `resolveComponent` name or registry entry the walk cannot place fails the build.**

### `builder-blocks/`: the block definitions

Collects `app/blocks/**/*.block.ts` into the Nitro virtual module `#builder-blocks` (server only; typed by
`shared/builderBlocks.d.ts`; `vitest.config.mts` aliases it to a fixture set). See `builder-blocks.md`.
