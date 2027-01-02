---
paths:
  - "app/blocks/**"
  - "shared/builder/**"
  - "modules/builder-blocks/**"
  - "scripts/builder/**"
  - "app/builder/{pages,forms,labels}/**"
  - "app/components/PageSection/Element.vue"
  - "app/components/PageSection/Element/**"
  - "app/utils/{uiComponents,uiElement,uiElementProps,storeForm}.ts"
  - "server/utils/builderCatalogue.ts"
  - "test/fixtures/builder/**"
---

# Page-builder blocks and elements

Read this before you change a block definition, a generated Nuxt UI element, the catalogue, a store form or
the Nuxt UI version.

## Where the pieces are

| Path | Holds |
|---|---|
| `app/blocks/<type>.block.ts` | One block each, a default-exported `defineBlock(...)` |
| `shared/builder/defineBlock.ts` | The definition and what it refuses |
| `shared/builder/fields.ts` | `builderField`, the shared constraints |
| `app/utils/componentRegistry.ts` | Which component draws each type |
| `server/utils/builderCatalogue.ts` | The catalogue, built when the server loads |
| `scripts/builder/nuxt-ui/` | The decisions and the generator of Nuxt UI elements |

## A block definition is data only

A definition holds no component, so the server catalogue bundles no rendering code. It has a Zod settings
schema and these fields. `defineBlock` refuses a malformed one at load. A new block file needs a server
restart in development.

| Field | Is |
|---|---|
| `version` | The block's version |
| `purpose` | Required: one or two English sentences, what it looks like and when to use it, written from its real template in every design. The catalogue carries it to Django and the gateway |
| `kinds` | Where it may stand |
| `translatable`, `refs` | JSON pointers into the settings |
| `limits`, `children` | How many, and which block types it holds |
| `groups`, `templates`, `feature`, `deprecated` | Where and when it is offered |
| `anchorOf` | The templates whose working part the section is. `templates` and `maxPerTemplate: 1` follow from it. No feature, second kind or required setting. `builderRealBlocks.spec.ts` holds it to `PAGE_ANCHORS` |
| `upgrade` | Steps from a version to the next, below |
| `presets` | Ready forms |
| `childList` | The list prop of the component that each allowed child feeds (`sectionProps`, `shared/builder/props.ts`) |
| `itemList` | The one prop that gets all children, of any type, as ordered `{ type, part }` (`PageSection/ElementGroup`) |
| `static` | Fixed parts by slot |
| `editor` | The editor's alone, never in the catalogue |

Rules for settings:

- Settings are camelCase. Give a block a translatable `title` only where the component reads it. Every array of
  objects is a child block. Use `builderField` for shared constraints.
- A data setting is `builderField.ref(kind, …)` or `query(…)`. `ref` takes only a kind the page loads by id
  (`DATA_RECORD_KINDS`), so a reference to any other kind (`page`, `contentPage`, `topic`) is a `refs` entry.
- A `refs` entry names a record by its kind (`BLOCK_REF_KINDS`), which Django checks at publish.
- `newsletter_signup`'s optional `topic` is the one `topic` ref: the newsletter its band signs visitors up to
  (`useNewsletterSignup`). The editor's picker finds topics only when asked for by name
  (`PICKER_REF_KINDS`, `kinds=topic`, `link-labels?topic=`), because a topic is never a link target.
- No block has a `nodeId` setting (`buildBlockCatalogue` refuses it).
- **An optional choice never holds the value its component draws when the setting is left out**, which is
  the editor's "Default". `test/unit/server/utils/builderOptionalChoices.spec.ts` states what each draws and
  fails a choice that offers it. Only elements that stores saved before this rule offer it
  (`offersDefaults`).

## The catalogue and what depends on it

- It is a constant of the build: `z.toJSONSchema` with `target: 'draft-2020-12'` and `io: 'input'`, every
  object closed.
- It is served short (`servedCatalogue`, `shared/builder/shortCatalogue.ts`): a shape several settings share is
  written once in `$defs`, and a list of block types by name in `childGroups` (`@<name>` in
  `children.allowed`).
- **Django and the agent gateway write it out in full**, so a change of the form ships in both of them first.
- A document nests eight levels (`BUILDER_MAX_NODE_DEPTH`, Django's `BUILDER_MAX_DEPTH`).
- Optional settings and children added to a block move no version. A new static slot does.

### Files that Django and the infrastructure read

- `test/fixtures/builder/catalogue/<design>.json`: the payloads the route serves, one per schema of
  `OWN_DESIGN_SCHEMAS` and `default.json` for the rest.
- `test/fixtures/builder/seeds/*.json`: the documents a new store starts with (`{key, document, i18n}`,
  edited by hand, fixed section ids).
- Django copies both, pinned, and seeds new stores. The infrastructure's deploy gate parses every catalogue
  file with the Django release it pairs with.
- `builderSeeds.spec.ts` fails when a catalogue differs from the build, a design's file is missing or left
  over, or a seed no longer parses. Regenerate, then review the diff:

  ```bash
  pnpm vitest run --project=unit test/unit/server/utils/builderSeeds.spec.ts -u
  ```

## Versions and upgrades

`upgrade[n]` is the list of steps that turn a version n node into n + 1. The steps are data (`UpgradeStep`),
run by `shared/builder/upgradeSteps.ts` and served in the catalogue. **Django runs the same steps on what it
stores**, so a new version is written here alone. Only a new **kind** of step needs Django first.

| Step | Does |
|---|---|
| `drop` | Removes a setting: `{ do: 'drop', at: '/avatar' }` |
| `rename` | Renames it |
| `map` | Maps a value to its new name, or `null` for the default: `{ do: 'map', at: '/surface', values: { default: null } }` |
| `set` | Writes a value |
| `part` | Makes a static part from settings named by pointer (`/prompt/ctaText` inside an object) |

- Use those. The other kinds are the shapes of a few first versions.
- Translations follow by themselves (`upgradeNodeTranslations`).
- Both sides are held to `test/fixtures/builder/upgrade-cases.json`.
- To remove a value from a choice or a setting from a block, publish the next version with the step. Stored
  documents and browser recovery copies then follow.

## Static parts and open slots

A **static part** is a fixed part of a block, named by slot, such as `{ primaryButton: 'button' }`.

- It is one node under the id `staticChildId(parentId, slot)` (`shared/builder/staticParts.ts`), made and
  copied with its section. It can be hidden, never moved, copied or removed alone.
- The component gets its props as the prop named after the slot. Django refuses a document that lacks one.

| Block | Part |
|---|---|
| Product and blog bands, `features_grid` | `seeAllButton`, drawn through `PageSection/Band`/`BandBold`'s `button` prop; an empty one is filled by the section (`useButtonElement`) |
| `features_grid`'s closing card | `promptButton` |
| `cta_banner` | `primaryButton` |
| `loyalty_hero` | `primaryButton`, `secondaryButton`, empty ones are the programme's own |
| `search_bar` | `search` |
| `faq` | `contactButton`. Hiding it hides the whole sentence that holds it, the shopping assistant mention included. A subheading takes the sentence's place, and the part is then not drawn |
| `contact_panel` | `primaryButton`, to the contact page |

Each empty button is drawn as it was before it could be filled.

### Open slots (`element_group`)

A static part whose block takes children: at most six of `badge`, `button`, `separator`, `alert`,
`avatar` and `image` (`itemList: 'elements'`).

- A section declares it as a `static` slot (`cta_banner` and `hero_showcase` have `extras`), with its own
  version and a `part` step that makes it empty.
- The editor needs nothing more: the library offers its children and the outline nests them. The children are
  moved, copied and removed as usual, while the slot itself can only be hidden.
- The section draws it with `<PageSectionElementGroup :group="extras" />` in every design that draws the
  section (`editor.designSettings` lists the slot for a design that does), dressed by
  `ELEMENT_GROUP_LOOKS`.
- Only elements that draw something count as content (`useElementGroup`, `useElementDraws`). A band with only
  unfinished elements is no band.
- A block at the second level holds elements itself, as children with an `itemList` (`feature_item`, without
  `image`, its picture being a setting), because a slot would need a fourth level.
- Every element type has a schematic (`builderSchematics.spec.ts`).

## Marks for the editor's canvas

- `sectionProps` gives every list child and part its own `nodeId`. The renderer puts it on the element that
  draws it with `useBuilderMark` (`mark(node)`, or `mark.items(nodes)` on a Nuxt UI list that draws its items,
  such as `UAccordion`), on the editor's preview only, so a click picks the node.
  `test/nuxt/builder/canvasMarks.spec.ts` fails on a drawn node without a mark.
- A text is marked by its setting (`:data-builder-text="mark.text('/heading')"`, a band's three through its
  `texts` prop, `BAND_TEXTS`), so a double click or Enter types over it (`app/builder/canvas/textEdit.ts`,
  `useBuilderTextEditing`). `canvasTexts.spec.ts` fails on a home page section's text outside its mark.

## `editor` metadata

| Key | Is |
|---|---|
| `title` | The settings that name a node in the outline, by path inside an object (`cells.c1`) |
| `category` | The library tab |
| `designSettings` | By design, the settings and static slots that design's `<type>@<design>` component draws. Its stores' form offers only those (`builderSettingsFields(definition, design)`). A static part left out is listed in the outline only while it holds a setting to clear (`builderPartDrawn`). `block-design-settings.spec.ts` holds every registry component to its form |
| `partSettings` | By static slot, the element settings that part's form and assistant asks offer (`builderSettingsFields(definition, design, part)`), checked against the element's schema when `buildEditorBlocks` builds the registry |
| `more` | Settings folded under "More settings" (all but `FIRST` of `blocks.ts` and an element's `upfront`) |
| `starts` | What an element gets when added by itself, such as a button's link |
| `most` | How many of one item kind fit (`blocks.<type>.most` in the labels) |

## Element blocks

An element block is one component a page holds.

- **Generated** from Nuxt UI (`button`, `card`, `page_grid`), below.
- **Hand-written** platform elements (`PLATFORM_ELEMENTS`): `image`, `text`, and the ones that draw what the
  store already has.

| Hand-written | Draws |
|---|---|
| `blog_posts` | Posts through a data setting, as a section does |
| `store_menu` | A menu of `useNavigation`, the header's own request (`useStoreMenuGroups`). A menu with no link draws nothing |
| `page_contents` | Links to the page's sections by their headings (`usePageContents`). Only such a page gets ids, in `PageSection/Renderer`, which measures each box: one that shows nothing keeps no gap and no link. A page with sections around an anchor hands them down with `provideHeadingSections` |
| `page_trail` | The page's own trail in place of the one at the top (`usePageTrail`) |
| `language_select`, `search` | The design's own controls (`useDesignPart`) |

Each is drawn by its own component in `elementRegistry` and draws nothing where the store has nothing
(`useElementDraws`).

### Generated elements

`scripts/builder/nuxt-ui/classify.ts` decides what every Nuxt UI component is to the builder (element,
container, form field, working part fed by store data, or not for a page) and what becomes of each prop,
slot and event. `offered.ts` decides which a merchant is offered, with their `purpose`, contents and
starting values.

```bash
node scripts/builder/nuxt-ui/generate.ts
```

It reads the installed package's types with the TypeScript compiler (`read.ts`, through
`.nuxt/tsconfig.app.json`, so a `choice` has the values this theme types) and writes, never by hand:

| File | Holds |
|---|---|
| `scripts/builder/nuxt-ui/table.txt` | Every component and property with its decision |
| `shared/builder/nuxt-ui/elements.json` | The offered elements, which `blocks.ts` turns into blocks (`nuxtUiBlocks`) |
| `app/utils/uiComponents.ts` | How the page loads and fills each (`UI_COMPONENTS`, `UI_BINDINGS`) |
| `shared/builder/nuxt-ui/upgrades.json` | Only added to (see "Updating Nuxt UI") |

- It stops on a part with no decision, and on a decision about a part that is gone.
- Run it after a Nuxt UI upgrade, a theme change or a changed decision, and read the diff.
- `test/unit/app/builder/nuxtUiTable.spec.ts` fails until the first three match.

**A new Nuxt UI element** is: an entry in `offered.ts`, its names and starting texts in both label files, a
drawing in `builderSchematics.ts`, and a `FILL` entry in `test/browser/store.ts` if it needs a record to show.
No block file and no component. What only one element has beside its component's settings (a button's
`action`) is `OWN` in `blocks.ts`.

### Drawing an element

- `PageSection/Element` draws it from `type`, the `part` (`sectionProps`) and the section's `look`, which
  dresses what the merchant left unchosen. A type with its own component comes from `elementRegistry`
  (which the text catalogue reads as roots of every design). Every other one is
  `PageSection/Element/Ui`, which turns the part into props (`uiElementProps`) and its children into slots.
- The `style` setting dresses it in steps of the design's scales (`STYLE_CLASSES`,
  `shared/builder/nuxt-ui/style.ts`, one static class each, which Tailwind reads through the `@source` of
  `main.css`). Never a class or value of the merchant's own. Its grounds are the two on which every text
  colour reads, and its widths never pass the room there is.
- What holds elements at their own width carries `ELEMENTS_FIT` (`app/utils/uiElement.ts`), so none widens
  a phone's page. A button label takes more lines where Nuxt UI would cut it (`Element/Button`).
  `test/browser/freeSectionPage.spec.ts` measures it with every text as long as allowed.
- What stands across stacks by the room it has, not the screen: the `stacked:` variant (`stacked-many:` for
  more than four) inside the `@container` box of `Element/Ui`.

### What draws, and what it starts with

- `useElementDraws` says whether there is anything to show: any of its `needs` and all of its `requires`
  (a link's words and address). One with nothing is left out of the page and noted on the editor's preview.
  One that holds others keeps its shape (`draws.stands`).
- An element starts only with words that read as finished on a shop: never an instruction, a made-up name
  or a number, because what an owner leaves untouched is published (`presets.spec.ts` lists them).
- An element the visitor closed draws nothing. `PageSection/Renderer` remembers which
  (`provideClosedElements`), so whatever held only that goes with it.

### Elements with items or data

Elements drawn from a list (`tabs`, `accordion`, `stepper`, `timeline`, `page_logos`) have a block per item
(`tabs_item`), with the properties the table gives it and `needs`, `requires` and `purpose` from its `items`
in `offered.ts`. An item with a `main` slot holds elements of its own.

- `useElementItems` turns items into props and slots, says which is open, keeps closed ones in the page so
  the browser's search can open them, and on the editor's preview opens the item holding the picked node
  (`useBuilderCanvasSelection`).
- A browser find (`beforematch`) may reach only the innermost closed place. It opens every closed place
  around it, each element its own, and goes no further, or an accordion would turn once more.
- Data elements (`table`, `chart`, `tree`, `progress`, `progress_group`) use `useElementData`. Row texts and
  point numbers are named places (`c1` to `c8`, `v1` to `v6`), each matching the column or series of the
  same place, hidden ones counted (`childPlaces`, `place`).
  - A chart also shows its numbers as a table (`Element/Numbers`), a lone number as a dot, and its colours
    are mixed with the title's so each stands out 3:1 from every ground. A ring with nothing above zero draws
    nothing.
  - A closed tree level stays in the page as closed tabs do. A wide table scrolls in place
    (`Element/Scroll`).
- An element with two kinds of item states its room for both (`max` in `offered.ts`: fifty rows beside
  eight columns) and how many of one kind fit (`most`), which Django allows only up to
  `BUILDER_MAX_BLOCKS_PER_NODE`.

### Page components

Of Nuxt UI's page components, only those with something no section or element has are offered:
`page_section` (words, what stands under them in `body`, and elements beside), `page_feature` and
`pricing_plans` (drawn by `Element/Plan`). The table says what does each other one's work.

- **A price plan is a service's.** Its price is text, with no earlier price and no structured data. The
  30-day lowest price (Directive 98/6/EC art. 6a) is a rule for goods, and an unprovable earlier price of a
  service is a misleading claim (Directive 2005/29/EC).

### Moving content

`marquee`, moving logos and an autoplaying carousel stand in `Element/Moving`.

- Its button stops the movement. It stands still for visitors who asked for less motion and on the editor's
  preview.
- What repeats is in `Element/Copy`, which screen readers and the keyboard skip. While the keyboard is in a
  moving row, the row stands at its start and scrolls to the focus.
- "Stopped" is an attribute of the button's box (`data-paused`) read by a static class, because a press can
  come before hydration, which patches no class.
- In a carousel, arrow keys and swipes that start on a control that takes them stay that control's
  (`swipesCarousel`). On the editor's preview the slide with the picked node comes into view.

## Opening elements and windows

An element that opens at a press (`opens` in `offered.ts`) has its button as the static part `trigger`, a
`button` whose form leaves out link and action (`partSettings`). `Element/Opener` draws it, and a preset may
give it words (`trigger.label`).

- `place` is a box beside the button (`popover`), a menu (`dropdown_menu`) or more under it
  (`collapsible`, the one whose closed content is in the server's HTML, `hidden="until-found"`).
- `window` is a window over the page (`modal`, `slideover`: `BUILDER_WINDOW_TYPES`), drawn by
  `PageSection/Window` and opened by the button action `openWindow`.
- `Action/OpenWindow` finds it among the page's sections (`usePageWindows`, over the sections that
  `useBuilderSections` provides), loads its scripts at the press,
  drops a pending press on navigation or unmount, and returns focus without scrolling
  (`useWindowOpening`). A link to a place of the page puts focus there and closes everything around
  (`useLinksWithinPage`).
- `openWindow` names the window by node id (`x-builder-node` lists the types), which a copy of the section
  follows (`withWindowTargets`).
- The server removes a target that is gone, hidden, empty or holds the button (`withoutLostWindows`,
  `shared/builder/windows.ts`), so no button does nothing. The editor's preview and action field say why.
- The action field and server share `openableWindows`: a label alone, or a chain of buttons that never
  reaches content, leaves a window empty. The page checks again what this device draws, once for all buttons
  (`windowsWithContent`).
- Each window keeps its own closed notices. On the editor's preview it is open while it or its content is
  picked, takes no focus and leaves the page behind pressable. The preview scrolls a picked element into
  view in its nearest scrolling box.

## Free sections, containers and buttons

- `free_section` holds any element (`children: { allowed: ELEMENT_TYPES }`, `@element` in the served
  catalogue). So do containers and an element's places (`element_slot`: a card's `footer`), down to eight
  levels.
- `PageSection/Elements` lays them out (small ones in a row at their width, `wide` ones of `UI_BINDINGS` on a
  row of their own) and dresses them by `FREE_LOOKS`.
- A `button` either follows a link (`to`) or does something (`action`, `builderField.action`).
  `BUILDER_ACTION_TARGETS` is the closed list: add a product to the cart or to favourites, copy an offer's
  code, open a window. Each acts on one thing: a `ref` data setting Django checks, or a node id.
- `BUILDER_ACTION_FEATURES` names the store features each needs. `withoutRefusedActions` removes the target
  when one is off or the page refuses it, before anything is read. A template's refusal
  (`refusesActions`, `STATIC_LAYOUT_ROUTES`) counts too, and an action that changes the cart or signs a guest
  in is named there for the checkout.
- `PageSection/Button` is the only place that binds a part to `UButton`
  (`section-buttons-are-bound-once.spec.ts`). An action's behaviour is a component of `PageSection/Action/`
  that draws nothing and hands it the label and state.
- **A new kind of action** is an entry in both tables, a target in `builderField.action`, a component there and
  a mode in `Builder/ActionField`. It moves no block version. Django must know its reference kind before the
  storefront serves it. `test/fixtures/builder/action-cases.json` holds both sides.
- An action with nothing to act on draws nothing, never its section's own link.

## Navigation menus are blocks

`header_menu`, `mobile_menu` and `footer_menu` are sections limited to their group, with `footer_column` and
`nav_link` children. `header_menu` and `footer_menu` are their groups' working parts (`groupAnchors`,
`groupDefaults`, `groupAccepts`, `shared/utils/sectionGroups.ts`).

- A link's `icon` is drawn beside its label by every design. A footer column has no icon.
- A link's `to` is the one link setting, `builderField.link()`: a route, an external address or a record
  (product, category, blog post, blog category, page type, content page), which Django checks and indexes.
- `navigationItems` (`shared/builder/navigation.ts`) turns a parsed group, with links answered by
  `resolveLinks`, into the `NavLink` and `NavColumn` shapes `useNavigation` reads
  (`shared/types/navigation.ts`).
- A link `resolveLinks` removed (record gone, feature off) is hidden at render, and a column left empty with
  it. The document keeps them.

## Icons in the builder

A store picks any Lucide icon (`Builder/IconPicker.vue`, the control of every `builderField.icon()` setting).

- Search and common icons are in `app/utils/builderIcons.ts`, the Greek search words in
  `app/builder/icons/el.json`, written by hand per icon-name word. A word with no good Greek is left out.
- An icon setting states `format: "builder-icon"`. The existing names are in the catalogue's `iconSets`
  (`server/utils/builderIcons.ts`, read from the installed package). So an update of
  `@iconify-json/lucide` changes the committed catalogues: regenerate them with `builderSeeds.spec.ts -u`.
- `formerIcons` lists names to offer nobody, each with its replacement or `null`.
- A page or menu brings the drawing of each icon outside `BUILDER_ICONS` (`resolveIcons`,
  `keepIconDrawings`). A name that does not exist is taken off its node with a warning.

## Starting designs for a new page

`app/builder/pages/<name>.json` (`{ document, i18n, notes }`) are the designs a new page can start from
(`builderPageDesigns`, `Builder/NewPage.vue`). They are data, never code per design.

- A new one is a file and its name in both label files (`pageDesigns.<name>`).
- The seeds spec holds it to the real blocks of every design, and `pageDesigns.spec.ts` to a text in both
  languages for every filled setting, and to naming no record, picture or colour.
- `notes` names the texts that tell the merchant what to write. Publish lists those still there
  (`builderPageNotes`) and does not block.
- Every other text is true of any store as it stands: no time limit, urgency or promise.
- `builderPageFromDesign` drops what the store has off and gives every node a fresh id. A card is the
  sections' schematics and the preview is the editor's canvas, so there is no picture to keep.
- A block version bump updates these files as it does the seeds.

## A store's own forms

`form` (`app/blocks/form.block.ts`). Django's `docs/builder/forms.md` is the contract. It reads the block
types and setting names out of the published page, so **renaming one is a change there first**.

- No block that needs a store feature may hold a form, at any depth (`nuxtUiBlocks.spec.ts`). Django would
  keep taking answers of a form the page no longer shows.
- Fields are generated as elements of class `field` in `classify.ts`. `FIELD_SETTINGS` is all a merchant sets;
  looks belong to the design. Left-out components have their reason there.
- `FIELD_TYPES` stand in a `form` only, never in `ELEMENT_TYPES`. A preset with a name in the labels
  (`presetNames`) is its own library row, as are the ready forms `app/builder/forms/*.json`
  (`formDesigns`, held by `formDesigns.spec.ts` to the blocks, both languages and Django's publish rules).

### Drawing and sending

- `PageSection/Element/Form.vue` and `FormField.vue` draw it. Every control uses the form's own script, since a
  `Lazy…` one could arrive after the button is on and miss what was typed.
- `app/utils/storeForm.ts` holds the rules (Django's `forms.values`, stricter only on a four-digit year), and
  `useStoreForm` sends to `POST /api/forms/answers`.
- How long an answer is kept is the store's public `formAnswersRetentionDays`, said beside the purpose. If the
  settings cannot be read, the privacy policy is said to say it.
- Django's 503 `form_answers_full` is the one shape written by hand (`shared/schemas/body/formAnswer.ts`): it
  reaches the page, no other 5xx body does.
- Date and time use the browser's fields. A field with a part missing reads as empty: only
  `validity.badInput` tells.
- A section with a form carries `formSource`, the published document and version an answer names
  (`group:header` or `group:footer` around those). A window hands on the source of the section it stands in.
- One form per page it stands on; one around the header or footer is the same on every page, and its send and
  thanks go with the visitor. If nobody had it open when Django accepted, the next to open it is thanked once.
- The editor's preview and share links send nothing (`useFormSource`).

### Nothing typed is lost, nothing reaches a tracker

- The same answers go under the same id until Django has them (a 504 is no failure).
- A form republished meanwhile is read again in place. A closed form reopens as it was left: values, id and
  any send under way are one entry of `STORE_FORMS_STATE`, in memory, keyed by document, form and page address,
  until Django has it or the visitor signs out (`plugins/auth.ts`). Django's field refusals are kept too.
- A send names the typing customer (`customer`, which stops at the route). The route refuses it under
  another session (`FORM_OTHER_CUSTOMER`) and the tab forgets it.
- Fields rest while a send is under way. The button is off until the page is live (after some seconds a
  server-drawn line, `data-form-late`, says so and links to contact). Errors are told as in every form
  (`errors-and-forms.md`).
- The form is masked from recordings, which stop at the first touch and while anything is filled in. GA4 hears
  `generate_lead` with nothing in it.

## Updating Nuxt UI

One pull request in this repository. What an update takes from an element stores already use becomes the
next version of its block, with steps that bring stored ones on
(`scripts/builder/nuxt-ui/upgrades.ts` compares the committed `elements.json` with the new package).

1. Bump `@nuxt/ui`, then `pnpm install` and `pnpm exec nuxt prepare`.
   `test/unit/app/builder/nuxtUiTable.spec.ts` fails.
2. Run `node scripts/builder/nuxt-ui/generate.ts` once. Where it stops on a part with no decision, or a
   decision about a part that is gone, fix `classify.ts` or `offered.ts` and run again. Where it reports a loss
   no step can mend (a place for elements, an item or element gone, a shorter text or number), keep what
   stores have, or write the kind of step needed, in Django first.
3. Read what it added to `upgrades.json`.
   - A property, value or style part that is gone is dropped, so the default is drawn. A new place for
     elements is made empty.
   - It writes `decide` where only a person can say, and nothing builds until each is replaced.
   - Something new of the same kind: `rename` (or a `map` value) if it took the place, else `drop` (or
     `null`).
   - A setting drawn another way when left out (`was` and `is`, from `elements.json` under `drawn`; for a
     switch, no default and `false` are the same): `{ "do": "set", "at": …, "value": … }` with the old value
     keeps the look, or delete the step to give stores the new one. A version with no step left goes too.
     `defineBlock` refuses a step whose result the schema refuses.
   - Nuxt UI's release notes say which. Defaults come from the component, its theme's `defaultVariants`
     (`.nuxt/ui/<component>.ts`) and its docs. Choices with no known default are under `noDefaultKnown` and
     marked `no default known` in `table.txt`.
   - A released step is never changed. Later changes are the next version.
4. Add a case for each newly versioned block to `test/fixtures/builder/upgrade-cases.json`, as stores saved
   it and as it must be, with a translation where a text moved. `upgradeCases.spec.ts` asks for one per
   upgradable block.
5. Update `app/builder/labels/el.json` and `en.json`. `labels.spec.ts` names what is missing or left over.
6. Bring `app/builder/pages`, `app/builder/forms` and the seeds on:

   ```bash
   pnpm vitest run --project=unit test/unit/app/builder/documentVersions.spec.ts -u
   ```

   Move by hand any `notes` on a text that moved (`pageDesigns.spec.ts` names it). Then regenerate the
   catalogues:

   ```bash
   pnpm vitest run --project=unit test/unit/server/utils/builderSeeds.spec.ts -u
   ```

To undo an uncommitted run, restore `elements.json` and `upgrades.json` together: the first is what the next
run compares with.

### After the release: `persist_block_upgrades`

Every release with a new block version needs it. The lead runs it in production, a dry run then the run,
right after the storefront is live and before anything is written against the new catalogue.

- An AI app's write sends the whole page back and Django refuses an older block anywhere in it
  (`block_version_outdated`), so until the run it cannot save such a page.
- Shoppers need no run (a stored page is upgraded at each read), nor does the editor (it upgrades what it
  opens). Django's next catalogue pin brings its seeds on.
- Meanwhile a storefront pod of before (during rollout or after rollback) draws a newer page without that
  element. Django refuses a version its catalogue copy lacks for as long as the copy lives
  (`BUILDER_CATALOGUE_REVALIDATE_SECONDS`).
- After a run, restore its backup before the storefront goes back. Django's `docs/builder/documents.md` has
  the whole order.
