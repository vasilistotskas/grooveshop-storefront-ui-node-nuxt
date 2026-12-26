import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { UApp, UInputNumber, USelect } from '#components'
import BuilderHeldList from '~/components/Builder/HeldList.vue'
import BuilderSettingsForm from '~/components/Builder/SettingsForm.vue'
import BuilderStyleField from '~/components/Builder/StyleField.vue'
import labels from '~/builder/labels/el.json'
import type { BuilderNode } from '~~/shared/types/builder'
import { makeBuilderDocumentRow } from '~~/test/fixtures/builderDocument'
import { resetBuilderEditorStores } from '~~/test/helpers/builderEditor'
import { setTenant } from '~~/test/helpers/tenant'

/** The one form of every element: its settings, its style part by part, and what it holds. */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
const { select } = vi.hoisted(() => ({ select: vi.fn() }))
mockNuxtImport('useBuilderEditorView', original => () => ({ ...original(), select }))

const slot = (): BuilderNode => ({ type: 'element_slot@1', settings: {} })
const badge = (label: string): BuilderNode => ({ type: 'badge@1', settings: { label } })
const card = (blocks: Record<string, BuilderNode> = {}): BuilderNode => ({
  type: 'card@1',
  settings: { title: 'Κάρτα' },
  blocks: { ...blocks, 'c-footer': slot() },
  blockOrder: [...Object.keys(blocks), 'c-footer'],
})

async function mountForm(node: BuilderNode, nodeId = 'c') {
  api.routes({
    '/api/builder/documents': [makeBuilderDocumentRow()],
    [`/api/builder/documents/${encodeURIComponent('template:home')}`]: {
      ...makeBuilderDocumentRow(),
      draft: { sections: { free: { type: 'free_section@1', settings: {}, blocks: { c: node }, blockOrder: ['c'] } }, order: ['free'] },
      i18n: {},
      draftCatalogueHash: 'h',
    },
  })
  await useBuilderEditorStore().open('template:home')
  useBuilderEditorStore().role = 'admin'
  const wrapper = await mountSuspended(defineComponent({
    render: () => h(UApp, null, { default: () => h(BuilderSettingsForm, { documentKey: 'template:home', nodeId }) }),
  }))
  await flushPromises()
  return wrapper
}
const draft = () => useBuilderEditorStore().opened['template:home']!.copy.draft.sections.free!.blocks!.c!

beforeEach(() => {
  resetBuilderEditorStores()
  select.mockClear()
  setTenant({ schemaName: 'demo' })
})

describe('the form of an element', () => {
  it('shows what most merchants set, and keeps the rest closed under it', async () => {
    const wrapper = await mountForm({ type: 'badge@1', settings: { label: 'Νέο' } })
    const more = wrapper.get('details')

    expect(more.get('summary').text()).toBe('Περισσότερες ρυθμίσεις')
    expect(more.element.open).toBe(false)
    expect(more.text()).toContain(labels.settings.square.label)
    expect(more.text()).toContain(labels.settings.style.label)
    expect(wrapper.text().split('Περισσότερες ρυθμίσεις')[0]).toContain(labels.settings.color.label)
  })

  it.each([
    ['icon@1', labels.blocks.icon.settings.name.label, labels.settings.name.label],
    ['user@1', labels.settings.name.label, labels.blocks.chip.settings.position.label],
  ])('names the settings of %s as that element does', async (type, name, other) => {
    const wrapper = await mountForm({ type, settings: {} })

    expect(wrapper.text()).toContain(name)
    expect(wrapper.text()).not.toContain(other)
  })
})

describe('the style of an element', () => {
  const steps = (wrapper: Awaited<ReturnType<typeof mountForm>>) => wrapper.getComponent(BuilderStyleField).findAllComponents(USelect)
  /** The first select picks the part; the scales follow in their order. */
  const [PART, PADDING] = [0, 1]

  it('sets a step on the part picked, joins it to the others, and leaves nothing behind when taken off', async () => {
    const wrapper = await mountForm(card())

    steps(wrapper)[PADDING]!.vm.$emit('update:modelValue', 'lg')
    await flushPromises()
    expect(draft().settings.style).toEqual({ root: { padding: 'lg' } })

    steps(wrapper)[PART]!.vm.$emit('update:modelValue', 'title')
    await flushPromises()
    steps(wrapper)[PADDING]!.vm.$emit('update:modelValue', 'sm')
    await flushPromises()
    expect(draft().settings.style).toEqual({ root: { padding: 'lg' }, title: { padding: 'sm' } })

    steps(wrapper)[PADDING]!.vm.$emit('update:modelValue', '@unset')
    await flushPromises()
    expect(draft().settings.style).toEqual({ root: { padding: 'lg' } })

    steps(wrapper)[PART]!.vm.$emit('update:modelValue', 'root')
    await flushPromises()
    steps(wrapper)[PADDING]!.vm.$emit('update:modelValue', '@unset')
    await flushPromises()
    expect(draft().settings).toEqual({ title: 'Κάρτα' })
  })

  it('asks for no part of an element that has one', async () => {
    const wrapper = await mountForm({ type: 'kbd@1', settings: { value: 'Enter' } })

    expect(wrapper.getComponent(BuilderStyleField).text()).not.toContain('Σε ποιο σημείο')
  })
})

describe('what an element holds, in its form', () => {
  const buttons = (wrapper: Awaited<ReturnType<typeof mountForm>>) => wrapper.getComponent(BuilderHeldList).findAll('button')
  const named = (wrapper: Awaited<ReturnType<typeof mountForm>>, name: string) => buttons(wrapper).find(button => (button.attributes('aria-label') ?? button.text()) === name)!

  it('lists its elements and then its fixed parts, and opens one', async () => {
    const wrapper = await mountForm(card({ a: badge('Α'), b: badge('Β') }))

    expect(buttons(wrapper).map(button => button.attributes('aria-label') ?? button.text())).toEqual([
      'Α', 'Μετακίνηση πάνω: Α', 'Μετακίνηση κάτω: Α', 'Β', 'Μετακίνηση πάνω: Β', 'Μετακίνηση κάτω: Β',
      labels.parts.footer.label, 'Προσθήκη στοιχείου',
    ])
    await named(wrapper, 'Β').trigger('click')
    expect(select).toHaveBeenCalledWith(builderNodeRef('template:home', 'b'))
  })

  it('moves an element among the elements, the ends still', async () => {
    const wrapper = await mountForm(card({ a: badge('Α'), b: badge('Β') }))
    expect(named(wrapper, 'Μετακίνηση πάνω: Α').attributes('disabled')).toBeDefined()
    expect(named(wrapper, 'Μετακίνηση κάτω: Β').attributes('disabled')).toBeDefined()

    await named(wrapper, 'Μετακίνηση κάτω: Α').trigger('click')

    expect(draft().blockOrder).toEqual(['b', 'a', 'c-footer'])
    // Through the store's own move, which the editor says aloud.
    expect(useBuilderEditorStore().moved).toMatchObject({ documentKey: 'template:home', nodeId: 'a', index: 1 })
  })

  it('adds an item at once where there is one kind', async () => {
    const logos = await mountForm({ type: 'page_logos@1', settings: {} })
    await named(logos, `Προσθήκη: ${labels.blocks.page_logo.label}`).trigger('click')
    expect(Object.values(draft().blocks!).map(({ type }) => type)).toEqual(['page_logo@1'])
    expect(useBuilderLibraryStore().target).toBeNull()
  })

  it.each([['tabs', 'tabs_item'], ['accordion', 'accordion_item'], ['stepper', 'stepper_item'], ['timeline', 'timeline_item']] as const)('adds an item of %s with the words it starts with, and asks the library for what goes in it', async (type, item) => {
    const list = await mountForm({ type: `${type}@1`, settings: {} })
    await named(list, `Προσθήκη: ${labels.blocks[item].label}`).trigger('click')
    const [[id, added]] = Object.entries(draft().blocks!) as [[string, BuilderNode]]
    expect([added.type, added.settings]).toEqual([`${item}@1`, labels.presets[item].default])

    const inside = await mountSuspended(defineComponent({ render: () => h(UApp, null, { default: () => h(BuilderSettingsForm, { documentKey: 'template:home', nodeId: id }) }) }))
    await inside.getComponent(BuilderHeldList).findAll('button').at(-1)!.trigger('click')
    expect(useBuilderLibraryStore().target).toMatchObject({ documentKey: 'template:home', parentId: id })
  })

  it('keeps a number of a chart as it was typed, with the comma of the language', async () => {
    const form = await mountForm({ type: 'chart_point@1', settings: { label: 'Ιαν' } })
    const input = form.findAllComponents(UInputNumber)[0]!.get('input')
    await input.setValue('1.234,56')
    await input.trigger('blur')
    await flushPromises()
    expect(draft().settings).toEqual({ label: 'Ιαν', values: { v1: 1234.56 } })
  })

  it('asks the library where there are more kinds', async () => {
    const wrapper = await mountForm(card())
    await named(wrapper, 'Προσθήκη στοιχείου').trigger('click')
    expect(useBuilderLibraryStore().target).toMatchObject({ documentKey: 'template:home', parentId: 'c' })
  })

  it('is not there for an element that holds nothing', async () => {
    const wrapper = await mountForm(badge('Νέο'))

    expect(wrapper.getComponent(BuilderHeldList).find('section').exists()).toBe(false)
  })
})
