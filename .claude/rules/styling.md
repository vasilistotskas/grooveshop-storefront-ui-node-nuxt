---
paths:
  - "app/assets/**"
  - "app/app.config.ts"
  - "app/utils/voltTheme.ts"
  - "app/utils/bandGround.ts"
  - "shared/theme/**"
  - "app/components/PageSection/**"
  - "app/components/variants/*/PageSection/**"
---

# Styling: tokens, colour schemes, fields

Read this before you change the stylesheets, `app.config.ts`, the theme or how a section paints itself.

## The stack

- Tailwind CSS 4 with the Nuxt UI v4 theme. Primary is `neutral`, neutral is `zinc`
  (`app/app.config.ts`). Custom tokens such as `--ui-secondary`, `--ui-bg`, `--ui-liked` and the status
  colours, with dark variants, are in `app/assets/css/main.css`.
- `main.css` also holds the containers (`--container-main`, `--container-8xl`), the `.article` typography
  class of blog and CMS content, and reduced-motion support.
- `app.config.ts` adds sizes and variants to Nuxt UI components and sets their defaults.
- A table in rich text sits in a scrolling `.rich-table` box that `sanitizeRichHtml` adds, words whole, so
  no renderer turns the table into a block or breaks its words.

## A part of the page in the other colour scheme

Nuxt UI's `.light` or `.dark` class on an element switches every token inside it. Every colour-scheme
block is written for such a part as well as for `<html>`.

| Where | Selectors |
|---|---|
| `main.css` | `.light, :root` and `.dark` |
| Volt blocks | `[data-design="volt"] :where(.light)` and `:where(.dark)` |
| The store's theme (`themeCss`) | `html:root, html .light` and `html.dark, html .dark` |
| Accessibility toolbar (`accessibility.css`) | `:root.a11y-<name> :where(.light, .dark)` |

- A forced part redeclares faces and colours on itself, so a preference that sets one on `<html>` only
  would stop there.
- A scheme token reads the per-element scales (`var(--ui-color-primary-100)`), never Nuxt UI's `--color-*`
  aliases, which `<html>` resolves once. So a forced part takes the store's colours, and the innermost class
  wins.
- Content inside paints with tokens only. A named colour does not follow the scheme, and Tailwind's
  `dark:` variant follows the nearest `.dark` ancestor, the page's included.
- High contrast is white on black in either scheme, so the `dark:` variant also applies under
  `.a11y-contrast`. A fixed light shade needs its `dark:` side to be readable there.
- `test/unit/shared/theme/schemes.spec.ts` computes the cascade from the real stylesheets and pins what
  `<html>` computes (`test/fixtures/builder/theme-root-tokens.json`), so a page with no forced part does not
  change. To recompute the pin from another revision:

  ```bash
  THEME_BASELINE_REF=origin/main pnpm vitest run --project=unit test/unit/shared/theme/schemes.spec.ts -t baseline
  ```

## A long word or link never widens a page

- `body` has `overflow-wrap: break-word` (`main.css`), which all text inherits. Do not repeat it in a text
  style.
- A flex or grid box still counts the whole word in its least width. The box around a text a store writes
  takes `min-w-0`, or `w-full` where a column aligns it.
- `wide` stores in `test/browser` hold long texts (`WIDE`, `LONG_WORD` in `store.ts`). Add a new place for a
  store's text there.

## Form fields have one shape in Volt

`FIELD_SIZES` and `field()` (`app/utils/voltTheme.ts`) give every kind of field, lists, dates, numbers and
long text included, the height of the button of its size (36, 44, 52 and 56 px), the same corners, line,
text and focus, and room for an icon.

- A form's fields name no size, so all are 44 px. Use `lg` or `xl` only for a field alone beside a large
  button.
- Never give a form's field a size, colour or height of its own. `test/browser/formPages.spec.ts` measures
  them.
