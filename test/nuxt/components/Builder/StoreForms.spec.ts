import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { UApp } from '#components'
import BuilderInspector from '~/components/Builder/Inspector.vue'
import BuilderLibrary from '~/components/Builder/Library.vue'
import BuilderSettingsForm from '~/components/Builder/SettingsForm.vue'
import labels from '~/builder/labels/el.json'
import type { BuilderNode } from '~~/shared/types/builder'
import { makeBuilderDocumentRow } from '~~/test/fixtures/builderDocument'
import { resetBuilderEditorStores } from '~~/test/helpers/builderEditor'
import { setTenant } from '~~/test/helpers/tenant'

/** A form in the editor: what the library offers for it, and what Django says stops its publish, said where it is put right. */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
const { select, picked } = vi.hoisted(() => ({ select: vi.fn(), picked: { value: undefined as { documentKey: string, nodeId: string } | undefined } }))
mockNuxtImport('useBuilderEditorView', original => () => ({ ...original(), select }))
mockNuxtImport('useBuilderSelection', () => () => ({ selection: picked, remove: vi.fn() }))

const KEY = 'template:home'
const submit: BuilderNode = { type: 'button@1', settings: {} }
const form = (blocks: Record<string, BuilderNode> = {}, settings: Record<string, unknown> = {}): BuilderNode =>
  ({ type: 'form@1', settings, blocks: { ...blocks, 'f-submitButton': submit }, blockOrder: [...Object.keys(blocks), 'f-submitButton'] })

async function openWith(node: BuilderNode) {
  api.routes({
    '/api/builder/documents': [makeBuilderDocumentRow()],
    [`/api/builder/documents/${encodeURIComponent(KEY)}`]: {
      ...makeBuilderDocumentRow(),
      draft: { sections: { free: { type: 'free_section@1', settings: {}, blocks: { f: node }, blockOrder: ['f'] } }, order: ['free'] },
      i18n: {},
      draftCatalogueHash: 'h',
    },
  })
  await useBuilderEditorStore().open(KEY)
  useBuilderEditorStore().role = 'admin'
}
const show = async (render: () => ReturnType<typeof h>) => {
  const wrapper = await mountSuspended(defineComponent({ render: () => h(UApp, null, { default: render }) }))
  shown.push(wrapper)
  await flushPromises()
  return wrapper
}
const copy = () => useBuilderEditorStore().opened[KEY]!.copy
const free = () => copy().draft.sections.free!

beforeEach(() => {
  resetBuilderEditorStores()
  useBuilderPublishProblems().report([])
  select.mockClear()
  setTenant({ schemaName: 'demo', availableLocales: ['el', 'en'] })
})
const shown: { unmount: () => void }[] = []
afterEach(() => {
  for (const wrapper of shown.splice(0)) wrapper.unmount()
})

describe('the library', () => {
  const rows = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')]
  const nameOf = (row: HTMLElement) => row.querySelector('[data-slot="itemLabel"]')!.textContent!.trim()
  const names = () => rows().map(nameOf)
  const pick = async (name: string) => {
    rows().find(row => nameOf(row) === name)!.click()
    await flushPromises()
  }
  const openIn = async (parentId: string) => {
    const wrapper = await show(() => h(BuilderLibrary))
    useBuilderLibraryStore().open(KEY, { parentId, index: 0 })
    await nextTick()
    await flushPromises()
    return wrapper
  }

  it('offers in a form its fields, the usual lines of text by name, and small texts; and no field outside one', async () => {
    await openWith(form())
    await openIn('f')
    const { presetNames, blocks } = labels
    expect(names().sort()).toEqual([
      ...Object.values(presetNames.input).map(({ label }) => label),
      ...['alert', 'separator', 'text', 'input', 'textarea', 'radio_group', 'select', 'checkbox_group', 'checkbox', 'input_number', 'input_date', 'input_time', 'input_rating'].map(type => (blocks as Record<string, { label: string }>)[type]!.label),
    ].sort())
    useBuilderLibraryStore().open(KEY, { parentId: 'free', index: 0 })
    await flushPromises()
    expect(names()).toEqual(expect.arrayContaining([blocks.form.label, ...Object.values(labels.formDesigns).map(({ label }) => label)]))
    expect(names()).not.toContain(presetNames.input.email.label)
  })

  it('adds an email that is one: its words, its kind, and required', async () => {
    await openWith(form())
    await openIn('f')
    await pick('Email')
    const added = free().blocks!.f!
    expect(added.blocks![added.blockOrder![0]!]).toEqual({ type: 'input@1', settings: { type: 'email', required: true, label: 'Email' } })
  })

  it('starts an empty form with one field to fill in, and nothing made up', async () => {
    await openWith(form())
    await openIn('free')
    await pick('Φόρμα')
    const [id, node] = Object.entries(free().blocks!).find(([key]) => key !== 'f')!
    expect(node.settings).toEqual({})
    expect(node.blockOrder!.map(child => node.blocks![child])).toEqual([{ type: 'input@1', settings: {} }, submit])
    expect(node.blockOrder!.at(-1)).toBe(`${id}-submitButton`)
  })

  it('adds a ready form with its English words, and picks it', async () => {
    await openWith(form())
    await openIn('free')
    await pick(labels.formDesigns.quote.label)
    const [id, node] = Object.entries(free().blocks!).find(([key]) => key !== 'f')!
    expect(node.settings.name).toBe('Ζήτηση προσφοράς')
    expect(copy().i18n.en![id]).toMatchObject({ '/purpose': 'We use your details only to send you the offer.' })
    expect(copy().i18n.en![`${id}-submitButton`]).toEqual({ '/label': 'Ask for an offer' })
    expect(select).toHaveBeenCalledWith(`${KEY}/${id}`)
  })

  it('lists a ready form that was added on top, and not the empty one', async () => {
    await openWith(form())
    await openIn('free')
    await pick(labels.formDesigns.quote.label)
    useBuilderLibraryStore().open(KEY, { parentId: 'free', index: 0 })
    await flushPromises()
    expect([...rows()[0]!.closest('[role="group"]')!.querySelectorAll<HTMLElement>('[role="option"]')].map(nameOf)).toEqual([labels.formDesigns.quote.label])
  })

  it('offers only the forms that fit in the levels left', async () => {
    // Boxes in boxes: the innermost has room for two levels, and the visit form takes three.
    const boxes = (levels: number, inner: BuilderNode): BuilderNode => levels === 0 ? inner : { type: 'container@1', settings: {}, blocks: { [`c${levels}`]: boxes(levels - 1, inner) }, blockOrder: [`c${levels}`] }
    await openWith(boxes(4, { type: 'container@1', settings: {} }))
    await openIn('c1')
    const forms = [labels.blocks.form.label, ...Object.values(labels.formDesigns).map(({ label }) => label)]
    expect(names().filter(name => forms.includes(name)).toSorted()).toEqual([labels.blocks.form.label, labels.formDesigns.quote.label].toSorted())
    useBuilderLibraryStore().open(KEY, { parentId: 'c2', index: 0 })
    await flushPromises()
    expect(names().filter(name => forms.includes(name))).toHaveLength(3)
  })

  it('finds a ready kind by its name', async () => {
    await openWith(form())
    await openIn('f')
    const search = document.querySelector<HTMLInputElement>('[role="dialog"] input')!
    search.value = 'τηλεφωνο'
    search.dispatchEvent(new Event('input'))
    await flushPromises()
    expect(names()[0]).toBe('Τηλέφωνο')
  })
})

describe('what stops a publish', () => {
  const PATH = '/sections/free/blocks/f'
  const problem = (path: string, code: string, message: string): PublishProblem => ({ document: KEY, path, code, message })

  it('is said at the setting it names, whatever has none is not, until the setting is changed', async () => {
    await openWith(form({ i: { type: 'input@1', settings: {} } }))
    const publish = useBuilderPublishProblems()
    publish.report([
      problem(`${PATH}/settings/purpose`, 'form_purpose_missing', 'Πείτε γιατί ζητάτε τα στοιχεία.'),
      problem(`${PATH}/blocks/i/settings/label`, 'field_label_missing', 'Δώστε ετικέτα.'),
    ])
    const wrapper = await show(() => h(BuilderSettingsForm, { documentKey: KEY, nodeId: 'f' }))
    expect(wrapper.text()).toContain('Πείτε γιατί ζητάτε τα στοιχεία.')
    expect(wrapper.text()).not.toContain('Δώστε ετικέτα.')

    await wrapper.findAll('textarea')[0]!.setValue('Για να σας απαντήσουμε.')
    await flushPromises()
    expect(wrapper.text()).not.toContain('Πείτε γιατί ζητάτε τα στοιχεία.')
    expect(publish.of(KEY, 'i').map(({ code }) => code)).toEqual(['field_label_missing'])
  })

  it('is still said after the setting was translated, which solves nothing of the draft', async () => {
    await openWith(form())
    useBuilderPublishProblems().report([problem(`${PATH}/settings/purpose`, 'form_purpose_missing', 'Πείτε γιατί ζητάτε τα στοιχεία.')])
    const { setLocale } = useBuilderEditorView()
    const wrapper = await show(() => h(BuilderSettingsForm, { documentKey: KEY, nodeId: 'f' }))
    await setLocale('en')
    await flushPromises()
    await wrapper.findAll('textarea')[0]!.setValue('So that we can answer.')
    await flushPromises()
    await setLocale('el')
    await flushPromises()
    expect(wrapper.text()).toContain('Πείτε γιατί ζητάτε τα στοιχεία.')
  })

  it('is said over the form itself where it has no field, until it holds one', async () => {
    await openWith(form())
    picked.value = { documentKey: KEY, nodeId: 'f' }
    useBuilderPublishProblems().report([problem(`${PATH}/blocks`, 'form_without_fields', 'Η φόρμα δεν έχει πεδίο.')])
    const wrapper = await show(() => h(BuilderInspector))
    expect(wrapper.text()).toContain('Η φόρμα δεν έχει πεδίο.')

    const store = useBuilderEditorStore()
    store.change(KEY, insertNode(copy(), { parentId: 'f', index: 0 }, 'i', { type: 'input@1', settings: {} }))
    await flushPromises()
    expect(wrapper.text()).not.toContain('Η φόρμα δεν έχει πεδίο.')
  })
})

describe('the settings of a form', () => {
  it('say what the store must know: that the name is its own, that the purpose is read, and that a tick is no newsletter', async () => {
    await openWith(form({ c: { type: 'checkbox@1', settings: { label: 'Θέλω προσφορές' } } }))
    expect((await show(() => h(BuilderSettingsForm, { documentKey: KEY, nodeId: 'f' }))).text()).toContain('Οι επισκέπτες δεν το βλέπουν.')
    const tick = await show(() => h(BuilderSettingsForm, { documentKey: KEY, nodeId: 'c' }))
    expect(tick.text()).toContain('δεν γράφει κανέναν στο newsletter')
  })

  it('give the button of a form its look and its words, and nothing it could do instead of sending', async () => {
    await openWith(form())
    const wrapper = await show(() => h(BuilderSettingsForm, { documentKey: KEY, nodeId: 'f-submitButton' }))
    expect(wrapper.text()).toContain(labels.settings.label.label)
    expect(wrapper.text()).not.toContain(labels.settings.action.label)
    expect(wrapper.text()).not.toContain(labels.settings.to.label)
  })

  it('take the first day of a date from a calendar, and take it out again', async () => {
    await openWith(form({ d: { type: 'input_date@1', settings: { label: 'Ημέρα' } } }))
    const wrapper = await show(() => h(BuilderSettingsForm, { documentKey: KEY, nodeId: 'd' }))
    const first = wrapper.find<HTMLInputElement>('input[type="date"]')
    await first.setValue('2027-01-10')
    expect(free().blocks!.f!.blocks!.d!.settings).toEqual({ label: 'Ημέρα', minValue: '2027-01-10' })
    // A part of it taken out: empty to a script, and the saved day comes back once the field is left.
    const half = vi.spyOn(first.element, 'validity', 'get').mockReturnValue({ badInput: true } as ValidityState)
    await first.setValue('')
    expect(free().blocks!.f!.blocks!.d!.settings).toEqual({ label: 'Ημέρα', minValue: '2027-01-10' })
    await first.trigger('blur')
    expect(first.element.value).toBe('2027-01-10')
    half.mockRestore()
    await first.setValue('')
    expect(free().blocks!.f!.blocks!.d!.settings).toEqual({ label: 'Ημέρα' })
  })
})
