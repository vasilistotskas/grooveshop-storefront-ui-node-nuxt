<script lang="ts" setup>
import type { EditorCustomHandlers, EditorProps, EditorToolbarItem } from '@nuxt/ui'
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'

type TiptapEditor = Parameters<EditorCustomHandlers[string]['canExecute']>[0]

const props = defineProps<{
  /** The HTML the setting holds. */
  value: string
  /** The setting's name, for the editing area's accessible name. */
  label: string
  disabled: boolean
}>()

const emit = defineEmits<{
  /** The new HTML, or `undefined` when nothing is left in it. */
  update: [value: string | undefined]
}>()

const { t } = useStoreI18n('components/Builder/RichTextField')

/**
 * What the editor may write: only markup the store's sanitiser keeps
 * (`src/core/utils/sanitize.py` in Django, which refuses a save that would lose
 * content), so a merchant never types something a save refuses or a page
 * drops. Headings start at the second level, under the section's own title;
 * no code blocks and no images (pictures come with the media library).
 */
const STARTER_KIT: EditorProps['starterKit'] = {
  heading: { levels: [...BUILDER_RICH_TEXT_HEADING_LEVELS] },
  codeBlock: false,
  code: false,
  // No line added below a last table, so a stored table stays as it is (TipTap's
  // gap cursor writes below it); a list, quote or heading still gets one.
  trailingNode: { notAfter: ['table'] },
  link: { openOnClick: false, autolink: true, HTMLAttributes: { target: null, rel: null } },
}

// Django's sanitiser keeps `colspan` and `rowspan` on `td`/`th`, and `scope`
// on `th`, and strips `colwidth`. Column resizing is off because it writes
// inline widths, and `renderHTML` omits TipTap's default `<colgroup>` and
// `min-width` style so stored HTML stays clean.
const NO_COLWIDTH = { default: null, parseHTML: () => null, renderHTML: () => ({}) }

const BuilderTable = Table.extend({
  renderHTML({ HTMLAttributes }) {
    return ['table', HTMLAttributes, ['tbody', 0]]
  },
  addKeyboardShortcuts() {
    return {
      ...this.parent?.(),
      // Move cell by cell with Tab, and from the last cell let focus leave the
      // field instead of appending rows forever (WCAG 2.1.2).
      Tab: () => this.editor.commands.goToNextCell(),
      Escape: () => {
        if (!this.editor.isActive('table')) return false
        const root = this.editor.view.dom.closest('[data-slot="root"]')
        const target = root?.querySelector<HTMLElement>('[role="toolbar"] button:not(:disabled)')
        if (target) target.focus()
        else this.editor.commands.blur()
        return true
      },
    }
  },
}).configure({
  resizable: false,
})

const BuilderTableCell = TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      colwidth: NO_COLWIDTH,
    }
  },
})

const BuilderTableHeader = TableHeader.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      colwidth: NO_COLWIDTH,
      scope: {
        default: null,
        parseHTML: element => element.getAttribute('scope'),
        renderHTML: attributes => (attributes.scope ? { scope: attributes.scope } : {}),
      },
    }
  },
})

const EXTENSIONS = [BuilderTable, TableRow, BuilderTableHeader, BuilderTableCell]

function hasHeaderRow(editor: TiptapEditor): boolean {
  const { $from } = editor.state.selection
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth)
    if (node.type.name === 'table') {
      // Every cell, as TipTap's toggle reads it: a header column alone is no header row.
      return node.firstChild?.children.every(cell => cell.type.name === 'tableHeader') ?? false
    }
  }
  return false
}

const TABLE_HANDLERS = {
  insertTable: {
    canExecute: (editor: TiptapEditor) => !editor.isActive('table') && editor.can().insertTable({ rows: 3, cols: 3, withHeaderRow: true }),
    execute: (editor: TiptapEditor) => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }),
    isActive: () => false,
  },
  addRowBefore: {
    canExecute: (editor: TiptapEditor) => editor.can().addRowBefore(),
    execute: (editor: TiptapEditor) => editor.chain().focus().addRowBefore(),
    isActive: () => false,
  },
  addRowAfter: {
    canExecute: (editor: TiptapEditor) => editor.can().addRowAfter(),
    execute: (editor: TiptapEditor) => editor.chain().focus().addRowAfter(),
    isActive: () => false,
  },
  deleteRow: {
    canExecute: (editor: TiptapEditor) => editor.can().deleteRow(),
    execute: (editor: TiptapEditor) => editor.chain().focus().deleteRow(),
    isActive: () => false,
  },
  addColumnBefore: {
    canExecute: (editor: TiptapEditor) => editor.can().addColumnBefore(),
    execute: (editor: TiptapEditor) => editor.chain().focus().addColumnBefore(),
    isActive: () => false,
  },
  addColumnAfter: {
    canExecute: (editor: TiptapEditor) => editor.can().addColumnAfter(),
    execute: (editor: TiptapEditor) => editor.chain().focus().addColumnAfter(),
    isActive: () => false,
  },
  deleteColumn: {
    canExecute: (editor: TiptapEditor) => editor.can().deleteColumn(),
    execute: (editor: TiptapEditor) => editor.chain().focus().deleteColumn(),
    isActive: () => false,
  },
  deleteTable: {
    canExecute: (editor: TiptapEditor) => editor.can().deleteTable(),
    execute: (editor: TiptapEditor) => editor.chain().focus().deleteTable(),
    isActive: () => false,
  },
} satisfies EditorCustomHandlers

/** A bordered field like the form's inputs, spaced for a narrow pane, scrolling past a screenful of text. */
const EDITOR_UI = {
  root: 'rounded-md ring ring-accented ring-inset',
  content: 'max-h-96 overflow-y-auto',
  base: 'px-3 py-2 *:my-3 sm:px-3',
}

/**
 * The stored HTML as the editor reads it. The store keeps a table's
 * `<caption>`, which the editor's table has no place for and would read as a
 * first row of cells: it becomes a line above its table.
 */
function withCaptionsAbove(stored: string): string {
  if (!stored.includes('<caption')) return stored
  const { body } = new DOMParser().parseFromString(stored, 'text/html')
  for (const caption of body.querySelectorAll('table > caption')) {
    const line = body.ownerDocument.createElement('div')
    line.append(...caption.childNodes)
    caption.parentElement!.before(line)
    caption.remove()
  }
  return body.innerHTML
}

const editorRef = useTemplateRef('editorRef')
const html = computed(() => withCaptionsAbove(props.value))

function isFieldEmpty(): boolean {
  const editor = editorRef.value?.editor
  if (!editor?.isEmpty) return false
  let hasTable = false
  editor.state.doc.descendants((node) => {
    if (node.type.name === 'table') {
      hasTable = true
      return false
    }
  })
  return !hasTable
}

/**
 * An emptied editor still writes an empty paragraph; whether anything is
 * left is the editor's own document's answer (TipTap's `isEmpty`: no text
 * and no divider, plus any table even while its cells are still blank), so
 * an emptied field takes the setting out.
 */
function update(next: unknown): void {
  const value = typeof next === 'string' ? next : ''
  emit('update', isFieldEmpty() ? undefined : value)
}

const items = computed<EditorToolbarItem<typeof TABLE_HANDLERS>[][]>(() => {
  const editor = editorRef.value?.editor
  return [
    [
      { 'kind': 'mark', 'mark': 'bold', 'icon': 'i-lucide-bold', 'aria-label': t('bold'), 'tooltip': { text: t('bold') } },
      { 'kind': 'mark', 'mark': 'italic', 'icon': 'i-lucide-italic', 'aria-label': t('italic'), 'tooltip': { text: t('italic') } },
      { 'kind': 'mark', 'mark': 'underline', 'icon': 'i-lucide-underline', 'aria-label': t('underline'), 'tooltip': { text: t('underline') } },
      { 'kind': 'mark', 'mark': 'strike', 'icon': 'i-lucide-strikethrough', 'aria-label': t('strike'), 'tooltip': { text: t('strike') } },
    ],
    [
      {
        'icon': 'i-lucide-heading',
        'aria-label': t('heading'),
        'tooltip': { text: t('heading') },
        'content': { align: 'start' },
        'items': [
          { kind: 'paragraph', icon: 'i-lucide-pilcrow', label: t('paragraph') },
          ...BUILDER_RICH_TEXT_HEADING_LEVELS.map(level => ({ kind: 'heading' as const, level, icon: `i-lucide-heading-${level}`, label: t('headingLevel', { level }) })),
        ],
      },
      { 'kind': 'bulletList', 'icon': 'i-lucide-list', 'aria-label': t('bulletList'), 'tooltip': { text: t('bulletList') } },
      { 'kind': 'orderedList', 'icon': 'i-lucide-list-ordered', 'aria-label': t('orderedList'), 'tooltip': { text: t('orderedList') } },
      { 'kind': 'blockquote', 'icon': 'i-lucide-text-quote', 'aria-label': t('blockquote'), 'tooltip': { text: t('blockquote') } },
      { 'kind': 'horizontalRule', 'icon': 'i-lucide-separator-horizontal', 'aria-label': t('horizontalRule'), 'tooltip': { text: t('horizontalRule') } },
      {
        'icon': 'i-lucide-table',
        'aria-label': t('table'),
        'tooltip': { text: t('table') },
        'content': { align: 'start' },
        'items': [
          [
            { kind: 'insertTable', icon: 'i-lucide-table', label: t('tableInsert') },
          ],
          [
            { kind: 'addRowBefore', icon: 'i-lucide-rows-2-plus-top', label: t('tableAddRowBefore') },
            { kind: 'addRowAfter', icon: 'i-lucide-rows-2-plus-bottom', label: t('tableAddRowAfter') },
            { kind: 'deleteRow', icon: 'i-lucide-rows-2', label: t('tableDeleteRow') },
          ],
          [
            { kind: 'addColumnBefore', icon: 'i-lucide-columns-2-plus-left', label: t('tableAddColumnBefore') },
            { kind: 'addColumnAfter', icon: 'i-lucide-columns-2-plus-right', label: t('tableAddColumnAfter') },
            { kind: 'deleteColumn', icon: 'i-lucide-columns-2', label: t('tableDeleteColumn') },
          ],
          [
            {
              type: 'checkbox',
              icon: 'i-lucide-table-2',
              label: t('tableHeaderRow'),
              checked: editor ? hasHeaderRow(editor) : false,
              disabled: !editor?.can().toggleHeaderRow(),
              onUpdateChecked: () => { editor?.chain().focus().toggleHeaderRow().run() },
            },
            { kind: 'deleteTable', icon: 'i-lucide-trash', color: 'error', label: t('tableDelete') },
          ],
        ],
      },
    ],
    [{ slot: 'link' as const }],
  ]
})

// The link of the selection: an address the staff member types, applied to
// the selected words (or the link the cursor is in), or taken off them.
const linkOpen = ref(false)
const linkHref = ref('')
const linkError = ref(false)

function openLink(open: boolean): void {
  linkOpen.value = open
  if (!open) return
  const href: unknown = editorRef.value?.editor?.getAttributes('link').href
  linkHref.value = typeof href === 'string' ? href : ''
  linkError.value = false
}

function applyLink(): void {
  const href = linkHref.value.trim()
  if (href === '') {
    removeLink()
    return
  }
  if (!builderRichTextLinkAllowed(href)) {
    linkError.value = true
    return
  }
  editorRef.value?.editor?.chain().focus().extendMarkRange('link').setLink({ href }).run()
  linkOpen.value = false
}

function removeLink(): void {
  editorRef.value?.editor?.chain().focus().extendMarkRange('link').unsetLink().run()
  linkOpen.value = false
}
</script>

<template>
  <UEditor
    ref="editorRef"
    v-slot="{ editor }"
    :model-value="html"
    content-type="html"
    :starter-kit="STARTER_KIT"
    :extensions="EXTENSIONS"
    :handlers="TABLE_HANDLERS"
    :image="false"
    :mention="false"
    :editable="!disabled"
    :placeholder="{ placeholder: t('placeholder'), mode: 'firstLine' }"
    :editor-props="{ attributes: { 'aria-label': label, 'aria-multiline': 'true', 'role': 'textbox' } }"
    :ui="EDITOR_UI"
    class="w-full"
    @update:model-value="update"
  >
    <UEditorToolbar
      v-if="!disabled"
      :editor="editor"
      :items="items"
      class="flex-wrap border-b border-default p-1"
    >
      <template #link>
        <UPopover
          :open="linkOpen"
          @update:open="openLink"
        >
          <UButton
            icon="i-lucide-link"
            color="neutral"
            :variant="editor.isActive('link') ? 'soft' : 'ghost'"
            size="sm"
            :aria-label="t('link')"
          />
          <template #content>
            <form
              class="flex w-72 flex-col gap-2 p-2"
              @submit.prevent="applyLink"
            >
              <UFormField
                :label="t('linkHref')"
                :error="linkError ? t('linkInvalid') : undefined"
              >
                <UInput
                  v-model="linkHref"
                  placeholder="https://"
                  autofocus
                  class="w-full"
                />
              </UFormField>
              <div class="flex justify-end gap-1">
                <UButton
                  v-if="editor.isActive('link')"
                  color="neutral"
                  variant="ghost"
                  size="sm"
                  icon="i-lucide-unlink"
                  :label="t('linkRemove')"
                  @click="removeLink"
                />
                <UButton
                  type="submit"
                  size="sm"
                  :label="t('linkApply')"
                />
              </div>
            </form>
          </template>
        </UPopover>
      </template>
    </UEditorToolbar>
  </UEditor>
</template>

<style scoped>
/* The editor's table, and TipTap's caret below a last one. Here and not as
   classes in `ui`: the editor's chunk alone carries them, no page of the shop. */
:deep(.tableWrapper) {
  overflow-x: auto;
}

:deep(table) {
  width: 100%;
  border-collapse: collapse;
}

:deep(th),
:deep(td) {
  border: 1px solid var(--ui-border);
  padding: calc(var(--spacing) * 1.5) calc(var(--spacing) * 2.5);
  vertical-align: top;
  font-size: var(--text-sm);
  line-height: var(--text-sm--line-height);
}

:deep(th) {
  background-color: var(--ui-bg-elevated);
  text-align: start;
  font-weight: var(--font-weight-semibold);
}

:deep(th p),
:deep(td p) {
  margin-block: 0;
}

:deep(.selectedCell) {
  background-color: color-mix(in oklab, var(--ui-primary) 15%, transparent);
}

/* TipTap draws this line black, which a dark editor does not show. */
:deep(.ProseMirror-gapcursor)::after {
  border-top-color: var(--ui-border-inverted);
}
</style>

<i18n lang="yaml">
el:
  placeholder: Γράψτε εδώ…
  bold: Έντονα
  italic: Πλάγια
  underline: Υπογράμμιση
  strike: Διακριτή διαγραφή
  heading: Μορφή κειμένου
  paragraph: Κείμενο
  headingLevel: "Επικεφαλίδα {level}"
  bulletList: Λίστα με κουκκίδες
  orderedList: Αριθμημένη λίστα
  blockquote: Παράθεση
  horizontalRule: Διαχωριστική γραμμή
  table: Πίνακας
  tableInsert: Εισαγωγή πίνακα
  tableAddRowBefore: Προσθήκη γραμμής πάνω
  tableAddRowAfter: Προσθήκη γραμμής κάτω
  tableDeleteRow: Διαγραφή γραμμής
  tableAddColumnBefore: Προσθήκη στήλης αριστερά
  tableAddColumnAfter: Προσθήκη στήλης δεξιά
  tableDeleteColumn: Διαγραφή στήλης
  tableHeaderRow: Γραμμή επικεφαλίδας
  tableDelete: Διαγραφή πίνακα
  link: Σύνδεσμος
  linkHref: Διεύθυνση συνδέσμου
  linkInvalid: Μια διεύθυνση https:// ή μια διαδρομή του καταστήματος που αρχίζει με /.
  linkApply: Εφαρμογή
  linkRemove: Αφαίρεση συνδέσμου
en:
  placeholder: Write here…
  bold: Bold
  italic: Italic
  underline: Underline
  strike: Strikethrough
  heading: Text style
  paragraph: Text
  headingLevel: "Heading {level}"
  bulletList: Bulleted list
  orderedList: Numbered list
  blockquote: Quote
  horizontalRule: Divider
  table: Table
  tableInsert: Insert table
  tableAddRowBefore: Add row above
  tableAddRowAfter: Add row below
  tableDeleteRow: Delete row
  tableAddColumnBefore: Add column before
  tableAddColumnAfter: Add column after
  tableDeleteColumn: Delete column
  tableHeaderRow: Header row
  tableDelete: Delete table
  link: Link
  linkHref: Link address
  linkInvalid: An https:// address, or a store path that starts with /.
  linkApply: Apply
  linkRemove: Remove link
</i18n>
