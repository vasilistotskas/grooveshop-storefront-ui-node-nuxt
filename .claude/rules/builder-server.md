---
paths:
  - "server/api/builder/**"
  - "server/api/admin/cache/**"
  - "server/api/texts/**"
  - "server/utils/builder*.ts"
  - "server/utils/builderData/**"
  - "server/utils/textCatalogue.ts"
  - "server/utils/textValidation.ts"
  - "server/plugins/builder-render-epoch.ts"
  - "shared/builder/**"
  - "modules/builder-blocks/**"
  - "modules/text-catalogue/**"
---

# Page builder and store texts: server side

Loads when you touch the builder's or texts' server code, `shared/builder/` or their modules. It holds the
contracts between files and with Django. How each route works is in its file's header comment.

## Staff routes

All of `server/api/builder/**` except `navigation`, `pages`, `catalogue`, `shared` and `session` is staff only.

- Call `requireBuilderStaff(event)` and pass its `headers` to Django (`Authorization: StaffBearer <token>`).
- Never cache a staff route, and answer `private, no-store`.
- Only `server/api/builder/**` and `server/utils/builderSession.ts` may name the staff session. Cached renders are
  anonymous (`test/unit/source-rules/builder-session-is-private.spec.ts`).
- Return Django's refusals unchanged, so the editor can act on them. A 5xx body passes only where a route
  documents it (`storefront_unavailable` on a draft save, the assistant's `unavailable`).
- Django decides by role. For example, STAFF may look but not publish, and only ADMIN and OWNER may delete a page.

| Routes | What they do |
|---|---|
| `session.{post,get,delete}` | Exchange Django's single-use ticket for a staff session |
| `documents/index`, `documents/[key]/**` | List, read, save, delete a document, and its versions and checkpoints |
| `preview.post` | Draw working copies as if released |
| `preview-links/**`, `shared/[token]` | Share-preview links |
| `publish`, `publish/check`, `schedules/**` | Publish now or later |
| `media/**` | The image library |
| `presence/**` | "Who else is editing" |
| `assistant*` | The AI assistant, through the agent gateway |
| `brand-guide*` | The store's brand guide, which the gateway puts in every AI prompt |
| `features`, `link-search`, `link-labels`, `whats-new` | What the editor's controls need |

### The staff session

- Django's admin ("Edit storefront") sends the browser to `/_builder?ticket=`. `POST /api/builder/session`
  exchanges the ticket server to server.
- The token is sealed in its own cookie, `__Host-builder-session` (HttpOnly, Secure, SameSite=Strict), with a key
  separate from the shopper's. The browser never gets it.
- `GET` answers 200 with `{ session: null }` when there is none, so a signed-out visit logs no error.
- Reading never creates a cookie.

### Saving and publishing

- A save, delete, version restore or brand-guide write is made against `If-Match`, the revision the editor holds.
  A page is created by saving against `0`.
- `publish` and schedule creation take `revisions`, each document's `draftRevision` that the person reviewed. A
  draft that moved since is a 409 `revision_conflict`.
- Restoring a version puts it back as the draft, never as the live page.
- The editor lets its saves settle before it publishes or checks, because Django reads the drafts it holds.
- The editor's assistant saves with `assistant: true`, and Django keeps the replaced draft as a version.
- Django validates every save against this build's block catalogue.

### Preview and share links

- `preview.post` and share links go through `builderPreviewOf`, the published pipeline, so they draw what
  publishing would serve. The editor's preview keeps nodes that would be left out for lack of data.
- A draft can show an unpublished image. The editor's preview reads it with the staff credentials, and a share
  link reads the images of its frozen documents with its token. Neither read is cached.
- A share link is public, and its token is the only credential. It is never cached, and is `noindex, nofollow`.

### The assistant

- Call the gateway with `callGatewayAssistant` (`server/utils/builderAssistant.ts`). It uses `node:http(s)`,
  because the gateway names the store by the real `Host` header, which `fetch` cannot set.
- The event stream is passed through unbuffered. Closing the response cancels the model call.
- A gateway 5xx body is dropped, except its documented 503 `unavailable`.
- The contract is the gateway's `.claude/rules/builder-assistant-sse.md`.

## Published reads

| Route | Cached as | Notes |
|---|---|---|
| `pages/[pageKey]` | The document only: function `builderPageDocument` | The route itself is not cached, so prices and names never freeze |
| `navigation` | Handler `builderChrome` | Fails rather than hide links it could not check |
| `catalogue`, `/api/texts/catalogue` | Not cached, ETag of the content | Public and tenant-free (`tenantBypass.ts`) |
| `/api/texts/overrides` | Handler `textOverrides` | Per store and language |

- A page has two halves. Django's resolved document is parsed and cached, then data, links and props are resolved
  per request (`renderBuilderPage`).
- `{ page: null }` means Django's `page_not_published`, and is cached. Any other failure propagates, so an outage
  is never taken for an unbuilt page.
- A link to something gone, or behind a switched-off feature, is removed, so no button leads to a 404.
- A failed read marks the render degraded or `no-store`, and it is not cached.
- A section component gets only props (`sectionProps`). No block definition or Zod reaches the public pages.
- Page bodies read a page only through `useBuilderPage`.
- Every block and page type exists in every design
  (`test/unit/source-rules/sections-have-a-component.spec.ts`).
- `publishedPagesForHost` (`server/utils/tenantSetting.ts`) gives the sitemap source and gate the same list of
  published pages, and fails closed.

## Cache names are a contract with Django

Django purges these by name. Renaming one stops an edit reaching visitors until the TTL runs out.

A surface is declared in the `cache_surfaces.py` of a Django app.

| Name | Purged by Django's surface |
|---|---|
| `builderPageDocument`, `builderChrome`, `builderDataMedia` | `builder` |
| `builderDataTargets` | `builder`, `page_config` |
| `builderDataProduct`, `builderDataCategory`, `builderDataBlogPost`, `builderDataBlogCategory`, `builderDataPromotion`, `builderDataSlug` | `products`, `categories`, `blog`, `promotions`: the ones whose records the read holds. A builder purge drops these too (`builderRecordDataMatchers`) |
| `textOverrides` | `store_texts` |

## The purge (`/api/admin/cache/purge`)

Django names `patterns` or `builderDocuments` (`template:home`, `page:summer-sale`, `group:header`, `theme`). The
storefront turns documents into keys, because only it knows its routes (`server/utils/builderDocumentPurge.ts`).

For `builderDocuments`, in this order (`patterns` are only purged):

1. For a page, template or group, drop the store's cached record data first.
2. Move the store's builder epoch (`moveBuilderEpoch`).
3. Purge the rendered pages.

- The order matters: a render after the purge must read Django, and one in flight must not store what it read.
- Record reads are keyed by the builder epoch too, so a later render never joins an earlier read.
- It takes more, never less, and only within `host`, which `builderDocuments` requires.
- An operation that meets a reconnecting Redis is repeated. One that still fails answers 503 with `keysLeft` and
  `epochsLeft`, never 200, so Django keeps what it queued.

## The document pipeline (`shared/builder/`)

The server and the editor run one implementation: `parseDocument`, `sectionProps`, `resolveLinks` and
`navigationItems`, each given a block registry (server `builderBlocks`, editor `builderEditorBlocks`).

- `parseDocument` upgrades each node to its block's current version, validates it and rebuilds it, so unknown keys
  never survive. It never throws for one bad node. The server logs each skipped node (`logSkippedNode`).
- It checks the document kind, the allowed children and the depth: eight levels for a document
  (`BUILDER_MAX_NODE_DEPTH`), and fewer under a block that sets `children.maxDepth`.
- A block whose store feature is off is skipped.
- The catalogue serves only the current version of each block. Older nodes are upgraded on read.

## Data settings

A block declares them with `builderField.ref` or `builderField.query`. One resolver reads them all
(`shared/builder/data.ts`, `server/utils/builderData/`) for the published page, preview and share link.

- The component gets `ResolvedRef` / `ResolvedQuery` under the setting's name, never the stored id or query.
- Reads are merged: all ids of a kind at once, each distinct list once.
- A setting with nothing to show either hides its node (`hide`) or hands the component a status (`empty`).
- Components read `ResolvedImage` (`readyImage`, `app/utils/builderImage.ts`), never a URL. A missing or failed
  image draws the component without one.
- A kind or source whose feature is off (`DATA_FEATURES`) is not read: it resolves as a record that is gone.
- A failed read is `failed`, not absent, and never hides anything.
- Record entries live `DATA_CACHE_SECONDS` with `swr: false`, because they hold prices.

## Fixtures Django is held to

Django keeps pinned copies of several (its `tests/fixtures/upstream-sources.lock.json`). A change to one needs
Django's copy updated.

| Fixture in `test/fixtures/builder/` | Holds |
|---|---|
| `catalogue/`, `seeds/` | Catalogues and seeded pages |
| `data-cases.json` | Data settings |
| `contrast-cases.json` | The theme's contrast rules |
| `page-address-cases.json` | Which page addresses are allowed |
| `upgrade-cases.json`, `placement-cases.json`, `template-cases.json`, `action-cases.json` | Upgrades, placement, templates, button actions |

`theme-scale-cases.json` holds the colour scales a port of `themeScaleFrom` must reproduce. Regenerate it with
`pnpm vitest run --project=unit test/unit/shared/theme/scaleCases.spec.ts -u`.

## Store texts

- The catalogue of every editable text of a build comes from `modules/text-catalogue`. Django's text editor reads
  it and asks `/api/texts/validate` before it stores an override.
- `?schema=<design>` on the catalogue and validate lists only what that design renders, plus `global`.
