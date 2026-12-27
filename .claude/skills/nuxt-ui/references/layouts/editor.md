# Editor Layout

The page editor's rich text field is `app/components/Builder/RichTextField.vue`,
a `UEditor` (TipTap) with a `UEditorToolbar`. It is the only editor in the
storefront; read it before changing it.

## Component tree

```
UEditor  content-type="html", v-model as HTML
└── UEditorToolbar  items from the field, a #link slot with a UPopover
```

## Rules

- The value is HTML (`content-type="html"`), and the editor may write only
  markup the store's sanitiser keeps (`src/core/utils/sanitize.py` in Django).
  So the `starter-kit` option turns off code blocks and inline code, limits
  headings to `BUILDER_RICH_TEXT_HEADING_LEVELS` and keeps links from opening
  on click; `:image="false"` and `:mention="false"`. A new node or mark needs
  the sanitiser to keep it first.
- Tables come from `@tiptap/extension-table` with column resizing off,
  `colwidth` dropped, `scope` kept on `<th>`, and `renderHTML` omitting
  `<colgroup>` and width styles. The editor's table has no caption, so a
  stored `<caption>` is given to it as a line above the table.
- No paragraph is added below a text that ends in a table (`trailingNode`'s
  `notAfter`), so a stored table stays as it is; TipTap's gap cursor writes
  below it. A list, quote or heading at the end still gets one.
- The toolbar is built from `EditorToolbarItem[][]` groups, with custom
  `TABLE_HANDLERS` passed via `:handlers` for the table dropdown menu; the
  header row is a `type: 'checkbox'` item, checked when every cell of the
  first row is a header. Every button has an `aria-label` and a tooltip from
  `t()`.
- The field's `aria-label` and `role="textbox"` go through `editor-props`. Inside
  a table, `Tab` / `Shift-Tab` move between cells and leave the field from its
  ends, and `Escape` moves focus to the toolbar.
- An emptied editor still holds an empty paragraph: the field reports `undefined`
  when TipTap's `isEmpty` is true and no table is present, so a setting is
  removed instead of saved empty.
- The field's box and spacing go through the `ui` prop (`root`, `content`,
  `base`). The table and the gap cursor are styled in the component's
  `<style scoped>` with Nuxt UI's variables: classes in `ui` would put the
  editor's rules in the stylesheet of every page.

## Props

`UEditor` and `UEditorToolbar` props, slots and the toolbar item kinds are in
`node_modules/@nuxt/ui/dist/runtime/components/Editor.vue.d.ts` and
`EditorToolbar.vue.d.ts`.
