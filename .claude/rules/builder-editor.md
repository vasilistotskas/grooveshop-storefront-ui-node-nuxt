---
paths:
  - "app/components/Builder/**"
  - "app/pages/_builder.vue"
  - "app/layouts/builder.vue"
  - "app/stores/builder*.ts"
  - "app/composables/useBuilder{Canvas,EditorView,Labels,Reference,Selection,Session,TextEditing,PublishProblems}.ts"
  - "app/utils/builder*.ts"
  - "app/builder/**"
---

# The page editor

Read this before you change the editor. The block definitions are in `builder-blocks.md`, and the assistant's
server side in `builder-server.md`. The editor is a platform tool, not a store design: it has no variant, and
its texts are in no store's text view.

## The staff shell

`app/pages/_builder.vue` (layout `builder`, `BuilderShell`, `useBuilderSession`) renders in the browser
(`<ClientOnly>`).

- It is `robots: false`, out of the sitemap and in no route rule. So it gets a per-request CSP nonce and
  `private, no-store`, and is never cached.
- It signs in with `?ticket=`, which leaves the address before the exchange, or the browser's session.

## Controls

- **Library** (`Builder/Library.vue`, opened only with `useBuilderLibraryStore().open`) is a
  `UCommandPalette` with its own filter off, because its search knows no Greek endings.
  `searchBuilderLibrary` (`app/utils/builderSearch.ts`, shared with the icon picker) finds rows.
- A block the library offers needs `description` and `words` in both label files, a schematic, and, when it
  stands among other elements, a place in `BUILDER_ELEMENT_GROUPS`.
- A refused row stays reachable with its reason: `aria-disabled`, never the palette's `disabled`.
- **Number fields** use `Builder/NumberInput.vue`, never a bare `UInputNumber`, which drops the thousands
  sign, so a Greek "1.5" would be 15. It reads the text first (`writtenNumber`) by its marks, with the store
  admin's rule (Django's `core.utils.numbers`: change both), and refuses what is not one whole number.

## The AI assistant

It is a second tab of the settings pane (`Builder/Assistant.vue`, also in the narrow screen's drawer).
Open it from the top bar button (under "More" when there is no room), a section's "Ask the assistant", or
Ctrl+K / Cmd+K (`Builder/Editor.vue`; the canvas forwards the key). Nuxt DevTools swallows Ctrl+K in
development: use the button there.

- State is the `builderAssistant` store. It holds the conversation, sends it with every ask, reads the
  gateway's SSE stream through `/api/builder/assistant` and can abort.
- **The assistant never writes.** It answers whole copies (`proposal`, up to three `ideas`).
  `app/utils/builderAssistant.ts` turns them into changes against the document **as sent**, so keeping one
  never reverts an edit made elsewhere.
- The panel lists changes field by field with every language's text, and the canvas draws the result without
  touching the editor's copy.
- **Keep** applies the chosen changes to the current copy through `store.change` (so undo works) and saves
  with `assistant: true` (`useBuilderAutosaveStore().keepFromAssistant`). Django records the version as kept
  from the assistant.
- A result is "Out of date" only when the asked node (with children and translations), or the whole document
  when none was selected, changed since it was read.
- The asks offered come from the block's definition (`builderAssistantAsks`,
  `builderSettingsFields(definition, design)`), never from a design's name.
- With a section selected, a radio switch (section or whole page) can ask about the page: `nodeId: null`,
  never the header or footer groups. The choice (`wholePage` in the store) outlives closing the panel.
  Picking another section, or that section's own "Ask the assistant" (`show('section')`), gives the ask back
  to the section. With nothing selected the ask is about the page.
- Missing-translation asks appear only for a store with more than one language.
- The no-profile and budget states come from `GET /api/builder/assistant`. The renewal date is printed as
  Django wrote it.
- "Uses your brand voice" shows once the store saved a brand guide. It links to the Brand voice panel
  (`panel=brand-voice`), where ADMIN and OWNER set the form of address, never-translate terms and, per
  language, about, tone, things to avoid and examples. It saves explicitly with `If-Match`.

## A page from a design

The assistant plans a page from pictures or an HTML file.

- The panel and `Builder/NewPage.vue` share `useBuilderReference`, `Builder/ReferenceField.vue` and the plan
  review (`Builder/PlanReview.vue`). Never make a second copy for another entrance.
- The caps are the gateway's (`BUILDER_REFERENCE_CAPS`). The browser draws each picture again in a worker
  (`app/builder/referenceWorker.ts`), so no file data is sent, and HTML goes as text, never drawn.
- `readDesign` gives the `review` and `buildPlan` sends it as an ordinary `change`. Nothing is built before.
  A retry reads the same design for the same page. Only `NewPage` makes a page.
- `Builder/Editor.vue` says once that a plan waits.
- A plan is a model's reading of a stranger's file: take only text, whole, and block types this build knows.
- Every code of `BUILDER_ASSISTANT_ERROR_CODES` has a sentence in both languages
  (`AssistantDesign.spec.ts`).
