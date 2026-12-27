import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import type { ShallowRef } from 'vue'
import type { EditorCustomHandlers } from '@nuxt/ui'
import { UApp, UEditor } from '#components'
import BuilderRichTextField from '~/components/Builder/RichTextField.vue'

/** TipTap's editor, as Nuxt UI's handlers name it. */
type TiptapEditor = Parameters<EditorCustomHandlers[string]['canExecute']>[0]

/**
 * A rich text setting: Nuxt UI's editor, writing only the markup the
 * store's sanitiser keeps, with a toolbar for it and a link of the
 * selection that is an https address or a path of the store.
 */
async function mount(value: string, disabled = false) {
  const updates: Array<string | undefined> = []
  const wrapper = await mountSuspended(defineComponent({
    render: () => h(UApp, null, {
      default: () => h(BuilderRichTextField, { value, label: 'Περιεχόμενο', disabled, onUpdate: (next: string | undefined) => updates.push(next) }),
    }),
  }), { attachTo: document.body })
  await flushPromises()
  // The editor's own instance, as the component exposes it (`defineExpose({ editor })`).
  const editor = () => (wrapper.findComponent(UEditor).vm.$.exposed as { editor: ShallowRef<TiptapEditor | undefined> }).editor.value!
  return { wrapper, updates, editor }
}

const area = (wrapper: Awaited<ReturnType<typeof mount>>['wrapper']) => wrapper.get('[aria-label="Περιεχόμενο"][contenteditable]')

describe('BuilderRichTextField', () => {
  it('shows the text the setting holds, in an editing area named by the setting', async () => {
    const { wrapper } = await mount('<p>Γρήγορη <strong>φόρτιση</strong></p>')

    expect(area(wrapper).attributes('contenteditable')).toBe('true')
    expect(area(wrapper).attributes('role')).toBe('textbox')
    expect(area(wrapper).html()).toContain('<strong>φόρτιση</strong>')
  })

  it('offers only the formatting the store keeps', async () => {
    const { wrapper } = await mount('<p>Κείμενο</p>')

    const offered = wrapper.findAll('button[aria-label]').map(button => button.attributes('aria-label'))
    expect(offered).toEqual(['Έντονα', 'Πλάγια', 'Υπογράμμιση', 'Διακριτή διαγραφή', 'Μορφή κειμένου', 'Λίστα με κουκκίδες', 'Αριθμημένη λίστα', 'Παράθεση', 'Διαχωριστική γραμμή', 'Πίνακας', 'Σύνδεσμος'])
  })

  it('writes what is typed as HTML, and an emptied field as no text', async () => {
    const { updates, editor } = await mount('<p>Κείμενο</p>')

    editor().chain().focus('end').insertContent(' νέο').run()
    await flushPromises()
    editor().commands.clearContent(true)
    await flushPromises()
    editor().commands.setContent('<p></p><p></p>', { emitUpdate: true })
    await flushPromises()

    expect(updates).toEqual(['<p>Κείμενο νέο</p>', undefined, undefined])
  })

  it('keeps the setting while there is no editor to say whether the field is empty', async () => {
    const { wrapper, updates } = await mount('<p>Κείμενο</p>')
    const field = wrapper.findComponent(UEditor)
    const exposed = field.vm.$.exposed as { editor: ShallowRef<TiptapEditor | undefined> }
    const instance = exposed.editor.value

    exposed.editor.value = undefined
    field.vm.$emit('update:modelValue', '<p>Νέο</p>')
    exposed.editor.value = instance

    expect(updates).toEqual(['<p>Νέο</p>'])
  })

  it('continues below a list at the end of the text, not inside it', async () => {
    const { updates, editor } = await mount('<ul><li><p>β</p></li></ul>')

    editor().chain().focus('end').run()
    editor().chain().focus('end').insertContent('ΝΕΟ').run()
    await flushPromises()

    expect(updates.at(-1)).toBe('<ul><li><p>β</p></li></ul><p>ΝΕΟ</p>')
  })

  it('keeps a field that holds only a divider: it shows something, though it has no text', async () => {
    const { updates, editor } = await mount('<p>Κείμενο</p>')

    editor().commands.setContent('<hr>', { emitUpdate: true })
    await flushPromises()

    expect(updates).toHaveLength(1)
    expect(updates[0]).toContain('<hr>')
  })

  it('links the selected words to a path of the store, and refuses an address the store would not keep', async () => {
    const { wrapper, updates, editor } = await mount('<p>Δείτε τις προσφορές</p>')
    editor().commands.selectAll()

    await wrapper.get('button[aria-label="Σύνδεσμος"]').trigger('click')
    await flushPromises()
    const input = document.querySelector<HTMLInputElement>('[role="dialog"] input')!
    input.value = 'javascript:alert(1)'
    input.dispatchEvent(new Event('input'))
    document.querySelector<HTMLFormElement>('[role="dialog"] form')!.requestSubmit()
    await flushPromises()
    expect(document.body.textContent).toContain('Μια διεύθυνση https:// ή μια διαδρομή του καταστήματος που αρχίζει με /.')
    expect(updates).toEqual([])

    input.value = '/offers'
    input.dispatchEvent(new Event('input'))
    document.querySelector<HTMLFormElement>('[role="dialog"] form')!.requestSubmit()
    await flushPromises()

    expect(updates.at(-1)).toBe('<p><a href="/offers">Δείτε τις προσφορές</a></p>')
  })

  it('shows STAFF the text with no toolbar, and lets them change nothing', async () => {
    const { wrapper } = await mount('<p>Κείμενο</p>', true)

    expect(area(wrapper).attributes('contenteditable')).toBe('false')
    expect(wrapper.find('button[aria-label="Έντονα"]').exists()).toBe(false)
  })

  it('inserts a table with a header row and no inline styles or colgroup, and edits rows, columns, header and removal', async () => {
    const { wrapper, updates, editor } = await mount('')

    const pickTableAction = async (label: string) => {
      await wrapper.get('button[aria-label="Πίνακας"]').trigger('click')
      await flushPromises()
      const item = [...document.querySelectorAll<HTMLElement>('[role^="menuitem"]')].find(el => el.textContent?.trim() === label)
      expect(item, `table menu item "${label}"`).toBeDefined()
      item!.click()
      await flushPromises()
    }

    await pickTableAction('Εισαγωγή πίνακα')
    const inserted = updates.at(-1)!
    expect(inserted).toContain('<table><tbody><tr><th><p></p></th><th><p></p></th><th><p></p></th></tr>')
    expect(inserted).not.toMatch(/colgroup|colwidth|style=/)

    const rowCount = () => area(wrapper).findAll('tr').length
    const colCount = () => area(wrapper).find('tr').findAll('th, td').length
    expect([rowCount(), colCount()]).toEqual([3, 3])
    expect(area(wrapper).findAll('th')).toHaveLength(3)

    // Move into a body cell so adding/removing rows and toggling the header row work from anywhere in the table.
    editor().commands.goToNextCell()
    editor().commands.goToNextCell()
    editor().commands.goToNextCell()

    await pickTableAction('Προσθήκη γραμμής κάτω')
    expect(rowCount()).toBe(4)
    await pickTableAction('Προσθήκη γραμμής πάνω')
    expect(rowCount()).toBe(5)
    await pickTableAction('Διαγραφή γραμμής')
    expect(rowCount()).toBe(4)

    await pickTableAction('Προσθήκη στήλης δεξιά')
    expect(colCount()).toBe(4)
    await pickTableAction('Προσθήκη στήλης αριστερά')
    expect(colCount()).toBe(5)
    await pickTableAction('Διαγραφή στήλης')
    expect(colCount()).toBe(4)

    // Header row off, then back on (from a body cell).
    expect(area(wrapper).findAll('th')).toHaveLength(4)
    await pickTableAction('Γραμμή επικεφαλίδας')
    expect(area(wrapper).findAll('th')).toHaveLength(0)
    await pickTableAction('Γραμμή επικεφαλίδας')
    expect(area(wrapper).findAll('th')).toHaveLength(4)

    // Deleting the only table leaves the field empty (`undefined`).
    await pickTableAction('Διαγραφή πίνακα')
    expect(area(wrapper).find('table').exists()).toBe(false)
    expect(editor().isEmpty).toBe(true)
    expect(updates.at(-1)).toBeUndefined()
  })

  it('keeps a pasted table from Word or a web page and drops styles, colgroup and colwidth', async () => {
    const { updates, editor } = await mount('')
    const pasted = [
      '<table class="MsoTableGrid" border="1" width="600" style="width:450pt;mso-border-alt:solid windowtext .5pt">',
      '<colgroup><col width="200"><col width="400"></colgroup>',
      '<thead><tr><th width="200" scope="col" style="font-family:Arial">Μέγεθος</th><th width="400" colwidth="400">Μήκος</th></tr></thead>',
      '<tbody><tr><td width="200" class="MsoNormal" data-extra="1">S</td><td colspan="1">40</td></tr>',
      '<tr><td colspan="2">Σημείωση</td></tr></tbody></table>',
    ].join('')

    editor().commands.insertContent(pasted)
    await flushPromises()

    expect(updates.at(-1)).toBe(
      '<table><tbody>'
      + '<tr><th scope="col"><p>Μέγεθος</p></th><th><p>Μήκος</p></th></tr>'
      + '<tr><td><p>S</p></td><td><p>40</p></td></tr>'
      + '<tr><td colspan="2"><p>Σημείωση</p></td></tr>'
      + '</tbody></table>',
    )
  })

  it('says the header row is on only while the whole first row is a header', async () => {
    const { wrapper, editor } = await mount('<table><tbody><tr><th><p>α</p></th><td><p>β</p></td></tr><tr><th><p>γ</p></th><td><p>δ</p></td></tr></tbody></table>')

    const headerRow = async () => {
      await wrapper.get('button[aria-label="Πίνακας"]').trigger('click')
      await flushPromises()
      return [...document.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"]')].find(el => el.textContent?.trim() === 'Γραμμή επικεφαλίδας')!
    }

    const headerColumnOnly = await headerRow()
    expect(headerColumnOnly.getAttribute('aria-checked')).toBe('false')
    headerColumnOnly.click()
    await flushPromises()

    expect(editor().getHTML()).toBe('<table><tbody><tr><th><p>α</p></th><th><p>β</p></th></tr><tr><th><p>γ</p></th><td><p>δ</p></td></tr></tbody></table>')
    const wholeRow = await headerRow()
    await vi.waitFor(() => expect(wholeRow.getAttribute('aria-checked')).toBe('true'))
  })

  it('shows a stored caption as a line above its table, never as a row of it', async () => {
    const { editor } = await mount('<table><caption>Μεγέθη σε <strong>cm</strong></caption><tbody><tr><th><p>S</p></th></tr></tbody></table>')

    expect(editor().getHTML()).toBe('<p>Μεγέθη σε <strong>cm</strong></p><table><tbody><tr><th><p>S</p></th></tr></tbody></table>')
  })

  it('round-trips stored table HTML unchanged, with no line added below a last table', async () => {
    const stored = '<table><tbody>'
      + '<tr><th scope="col"><p>Μέγεθος</p></th><th scope="col"><p>Μήκος</p></th></tr>'
      + '<tr><td rowspan="2"><p>S</p></td><td><p>40</p></td></tr>'
      + '<tr><td><p>42</p></td></tr>'
      + '</tbody></table>'

    const { editor } = await mount(stored)
    editor().commands.focus('end')

    expect(editor().getHTML()).toBe(stored)
  })
})
