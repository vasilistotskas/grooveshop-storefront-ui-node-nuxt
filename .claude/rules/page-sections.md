---
paths:
  - "app/components/PageSection/**"
  - "app/components/variants/*/PageSection/**"
  - "app/utils/bandGround.ts"
  - "app/utils/componentRegistry.ts"
  - "app/composables/useSessionAfterHydration.ts"
  - "app/components/ChunkFailureBoundary.vue"
---

# Page-builder section components

Read this before you change a section component or add a look to one. The block definitions are in
`builder-blocks.md`, templates in `page-templates.md`, and tokens in `styling.md`.

## A failing section takes only itself away

`PageSection/Renderer.vue` draws each section in `PageSection/Boundary.vue`, a `NuxtErrorBoundary` with an
empty error slot. It holds while the server draws too (`ssrErrorBoundary`, on with compatibility version 5).

- The page answers 200 with every other section. The failure is logged at `error`
  (`builder:section_failed` on the server, `vue:error` in the browser).
- A page the server drew without a section is degraded, and no cache keeps it (`markDegradedRender`).
- Only an error that left the section undrawn (setup, render, update) reaches the boundary.
  `PageSection/Body.vue` stops the others in the browser, where what the visitor sees is still good: a click
  handler's, reported as before, or a script their connection dropped.
- On the editor's preview a failed section keeps its mark, says so, and is drawn again on its next change.
- **A lost script is no failure of what a boundary is about.** Every other `NuxtErrorBoundary` wraps its
  content in `ChunkFailureBoundary`, or a lost script shows as the boundary's own error, such as a payment
  error. `test/unit/source-rules/error-boundaries-let-lost-scripts-be.spec.ts` holds it.
- What the server drew of a layout, a page body or a `<Lazy…>` component whose file is lost stays on the
  page (the patch of `@vue/runtime-core` in `patches/`).

## The session on a cached page

Cached routes are rendered anonymously (`shared/constants/prerender.ts`), and the visitor's session arrives
after the app resolves (`app/plugins/setup.ts`). A component hydrated **lazily** (`hydrate-on-visible`, the
builder's `lazySection`) hydrates after that.

- It reads the session with `useSessionAfterHydration()` for anything that changes what it renders, never
  the raw `useUserSession()`. `loggedIn` and `user` stay a guest's until it has mounted.
- Its `Lazy…` children are async and hydrate after the parent mounted, when the session is already the
  reader's. So a `Lazy…` element names the session only in its own `v-if` or `v-else-if`, which is false on
  the first render. A state that follows the session is two such elements, not one whose props do.
- `test/unit/source-rules/session-after-hydration.spec.ts` holds it.
- A component not on a lazily hydrated path may read the session directly: the account, checkout and cart
  pages are not cached, and the chrome hydrates with the page.

## Grounds and looks

- **Bands that draw their own frame** (`pull_quote`, `partner_strip`, `contact_panel`) take their ground
  from `bandGroundClass` (`app/utils/bandGround.ts`). `PageSection/Band.vue` paints the same grounds for
  sections that offer one. Each section has a default, and its `surface` choice offers the others.

  | Ground | Is |
  |---|---|
  | `default`, `muted` | The page's grounds |
  | `ink` | The store theme's dark scheme, in either page mode |
  | `primary` | A tint of the primary colour. Muted text does not read on it |
  | `soft` | A wash of the primary colour. Muted text reads on it |

- A design gives its bands a primary tint, cards and an accent of its own with optional tokens in its
  stylesheet (`--ds-band-primary`, `--ds-band-card`, `--ds-band-accent`, `--ds-on-band-accent`,
  `--ds-band-accent-hover`, described at the top of `bandGround.ts`), as `tenants/ekfyseosfyteias.css` does.
  Without them the page's tokens paint.
- A store sets its two band grounds in its theme (`ground` and `ink` of each scheme, the only optional keys
  of `shared/theme/settings.ts`). `themeCss` writes them as `--ds-theme-ground` and `--ds-theme-ink`.
- A plain muted band takes the store's ground through `BAND_MUTED`, never a bare `bg-muted`.
- Never colour a section for one design inside the section. A new ground also goes into
  `accessibility.css`, or high contrast loses to it (`schemes.spec.ts`).
- **One rule between two sections.** A band on the plain ground has a hairline above and below
  (`band-ruled`), and under another one none above. A new section with rules takes that class, never
  `border-y`. One with rules on a desk alone takes `lg:band-ruled`, the only variant the band below knows.
  A free section holding only the page trail is no band (`isTrailAlone`).
  `test/browser/bandRules.spec.ts` holds it.
- **A band's `colorScheme`** (`light`, `dark` or empty for the page's; `builderField.colorScheme()`) is a
  setting of `hero_showcase` and of the product and article rails. `colorSchemeClass` adds the scheme class
  and `text-default`, on the hero and on `PageSection/Band.vue`.
  `test/unit/source-rules/band-content-follows-the-color-scheme.spec.ts` keeps the shared sections and
  their cards on tokens. Webside's own product card paints with named colours and `dark:`, so it stays dark
  in a light band on a dark page.
- A design with its own section component (`<type>@<schema>`) may draw fewer settings. List them in the
  block's `editor.designSettings`: `block-design-settings.spec.ts` fails when list and component disagree.

### The magazine look

`look: 'magazine'` on `features_grid`, `media_text`, `story_timeline`, `image_gallery`, `cta_banner`,
`blog_posts_grid` and `blog_posts_list` is one frame, `PageSection/BandMagazine.vue`: a wide measure,
large headings (`PageSection/Headline`), dashed rules and no hairlines.

- It and `hero_banner`'s `layout` (`split`, `ring`, `card`, `type`: `HeroBannerLayout.vue`) are for every
  store. Ekfyseosfyteias's pages are drawn with them, and it has no section component of its own.
- `features_grid`'s `marker` (`PageSection/Seal`), `phoneLayout: 'row'` (`PhoneRow`), `layout: 'uneven'`
  (`unevenColumnsClass`) and what a card (`feature_item`) holds (a picture, a link, its own elements) work
  in either look.
- A linked card is one link, in its title and laid over the card (`CardTitle`), its focus line inside.
  Anything pressable stands beside that link (`CardElements`), never inside it.
- On the tinted cards of the magazine look the elements take `TINTED_CARD_LOOKS`, because the accent as
  text, or washed over the tint, falls under 4.5:1.
- `media_text`'s `imageBelow`, `imageFit: 'whole'` and extra `button` children work in either look too.
  `imageBelow` is a setting of its own: an older storefront drops a section with an unknown choice value
  but ignores an unknown setting.
- `features_grid` and `media_text` are the platform's grid of cards and page section. Extend them rather
  than add a second block for either job. (`page_section` of Nuxt UI is an element, not such a block.)
- A look, layout or ground that a preset does not show is listed in `DRESSED`
  (`test/browser/store.ts`), so the accessibility check draws it.
