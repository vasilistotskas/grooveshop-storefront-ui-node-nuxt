import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import type { Component } from 'vue'
import { UApp } from '#components'
import BuilderInspector from '~/components/Builder/Inspector.vue'
import inspectorSource from '~/components/Builder/Inspector.vue?raw'
import BuilderNodeActions from '~/components/Builder/NodeActions.vue'
import actionsSource from '~/components/Builder/NodeActions.vue?raw'
import BuilderOutlineTree from '~/components/Builder/OutlineTree.vue'
import outlineSource from '~/components/Builder/OutlineTree.vue?raw'
import BuilderPageSettings from '~/components/Builder/PageSettings.vue'
import settingsSource from '~/components/Builder/PageSettings.vue?raw'
import BuilderCanvas from '~/components/Builder/Canvas.vue'
import labels from '~/builder/labels/el.json'
import { makeBuilderDocumentInvalidError, makeBuilderDocumentRow, makeBuilderProblem } from '~~/test/fixtures/builderDocument'
import { failWith } from '~~/test/helpers/api'
import { resetBuilderEditorStores } from '~~/test/helpers/builderEditor'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * A page's working part in the editor: the contact page's form is in the
 * outline with a lock, it can be moved and nothing else, every control says
 * why, and what Django refuses about it is said in the editor's own words at
 * the section it names.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
vi.mock('~/pages/_builder.vue', () => ({ default: defineComponent({ render: () => null }) }))

const CONTACT = 'template:contact'
const urlOf = (key: string) => `/api/builder/documents/${encodeURIComponent(key)}`
const URL = urlOf(CONTACT)
const FORM = { type: 'contact_form@1', settings: {} }
const TEXT = { type: 'rich_text@1', settings: { content: '<p>Γεια</p>' } }
const NAME = labels.blocks.contact_form.label
const actions = componentTexts(actionsSource, 'NodeActions.vue')
const settings = componentTexts(settingsSource, 'PageSettings.vue')
const outline = componentTexts(outlineSource, 'OutlineTree.vue')
const inspector = componentTexts(inspectorSource, 'Inspector.vue')

const detail = (sections: Record<string, unknown>, { key = CONTACT, extra = {} }: { key?: string, extra?: Record<string, unknown> } = {}) => ({
  ...makeBuilderDocumentRow({ key }),
  draft: { sections, order: Object.keys(sections), ...extra },
  i18n: {},
  draftCatalogueHash: 'h',
})

let unmount: (() => void) | undefined

async function mount(component: Component, { key = CONTACT, node = 'form', sections = { text: TEXT, form: FORM } as Record<string, unknown>, extra = {}, props = {} } = {}) {
  api.routes({ '/api/builder/documents': [makeBuilderDocumentRow({ key })], [urlOf(key)]: detail(sections, { key, extra }) })
  const store = useBuilderEditorStore()
  store.role = 'admin'
  await store.open(key)
  const wrapper = await mountSuspended(defineComponent({
    render: () => h(UApp, null, { default: () => h(component, props) }),
  }), { route: `/_builder?doc=${key}&node=${key}/${node}`, attachTo: document.body })
  await flushPromises()
  unmount = () => wrapper.unmount()
  return { wrapper, store, order: () => store.opened[key]!.copy.draft.order }
}

const named = (wrapper: Awaited<ReturnType<typeof mount>>['wrapper']) => wrapper.findAll('button').map(button => button.attributes('aria-label') ?? button.text())

beforeEach(() => {
  resetBuilderEditorStores()
  clearNuxtData()
  setTenant()
})

afterEach(() => {
  unmount?.()
  unmount = undefined
})

describe('the outline', () => {
  it('says to a screen reader that it is locked and why, and keeps its handle', async () => {
    const { wrapper } = await mount(BuilderOutlineTree, { props: { documentKey: CONTACT, label: 'Αυτή η σελίδα' } })

    const rows = wrapper.findAll('[role="treeitem"]')
    expect(rows.map(row => row.text().replace(/\s+/g, ' ').trim())).toEqual([
      labels.blocks.rich_text.label,
      `${NAME}, κλειδωμένη: η σελίδα τη χρειάζεται, γι' αυτό μόνο μετακινείται`,
    ])
    expect(rows.every(row => row.find('[data-builder-drag]').exists())).toBe(true)
  })
})

/** The pages whose working part stays above every other section: each surface says so, and none offers to move it or to put a section over it. */
describe.each([
  ['template:cart', 'cart_main'],
  ['template:account', 'account_overview'],
  ['template:account-page', 'account_page'],
] as const)('a working part that stays first (%s)', (key, type) => {
  const sections = { main: { type: `${type}@1`, settings: {} }, text: TEXT }
  const at = { key, sections, node: 'main' }

  it('is said to stay first in the outline', async () => {
    const { wrapper } = await mount(BuilderOutlineTree, { ...at, props: { documentKey: key, label: 'Αυτή η σελίδα' } })
    expect(wrapper.findAll('[role="treeitem"]')[0]!.text().replace(/\s+/g, ' ').trim()).toBe(`${labels.blocks[type].label}, κλειδωμένη: η σελίδα τη χρειάζεται, γι' αυτό μένει πάντα πρώτη`)
  })

  it('is said to in the toolbar, where neither it nor the section below it is moved past the other', async () => {
    const { wrapper } = await mount(BuilderNodeActions, at)
    const disabled = (name: string) => wrapper.get(`button[aria-label="${actions.t(name)}"]`).attributes('disabled') !== undefined
    expect([disabled('moveUp'), disabled('moveDown')]).toEqual([true, true])
    await wrapper.get(`button[aria-label="${actions.t('locked.label')}"]`).trigger('click')
    await vi.waitFor(() => expect(document.body.textContent).toContain(actions.t('locked.whyFirst')))
    wrapper.unmount()

    resetBuilderEditorStores()
    const below = await mount(BuilderNodeActions, { ...at, node: 'text' })
    expect(below.wrapper.get(`button[aria-label="${actions.t('moveUp')}"]`).attributes('disabled')).toBeDefined()
  })

  it('is said to in the settings pane', async () => {
    const { wrapper } = await mount(BuilderInspector, at)
    expect(wrapper.text()).toContain(inspector.t('locked.staysFirst'))
    expect(wrapper.text()).not.toContain(inspector.t('locked.description'))
  })
})

describe('the phone menu nobody has made', () => {
  it.each([['test', 'phoneFollows'], ['webside', 'phoneOwn'], ['ekfyseosfyteias', 'phoneFollows']])('says what a phone lists in the design %s', async (schemaName, line) => {
    setTenant({ schemaName })
    const { wrapper } = await mount(BuilderOutlineTree, { props: { documentKey: 'group:mobile', label: 'Μενού κινητού' } })

    expect(wrapper.text()).toBe(outline.t(line))
  })
})

describe('the toolbar', () => {
  it('moves it, and offers no copy, no hiding and no removal, with the reason one press away', async () => {
    const { wrapper, order } = await mount(BuilderNodeActions)

    expect(named(wrapper)).toEqual([actions.t('askAssistant'), actions.t('moveUp'), actions.t('moveDown'), actions.t('addBelow'), actions.t('locked.label')])
    await wrapper.get(`button[aria-label="${actions.t('locked.label')}"]`).trigger('click')
    await vi.waitFor(() => expect(document.body.textContent).toContain(actions.t('locked.why')))

    await wrapper.get(`button[aria-label="${actions.t('moveUp')}"]`).trigger('click')
    expect(order()).toEqual(['form', 'text'])
  })

  it('offers every other section all it did', async () => {
    const { wrapper } = await mount(BuilderNodeActions, { node: 'text' })

    expect(named(wrapper)).toEqual(['askAssistant', 'moveUp', 'moveDown', 'duplicate', 'hide', 'addBelow', 'remove'].map(key => actions.t(key)))
  })

  it('shows a hidden one again, and removes one of two', async () => {
    const hidden = await mount(BuilderNodeActions, { sections: { form: { ...FORM, disabled: true } } })
    await hidden.wrapper.get(`button[aria-label="${actions.t('show')}"]`).trigger('click')
    expect(hidden.store.opened[CONTACT]!.copy.draft.sections.form).toEqual(FORM)
    expect(named(hidden.wrapper)).not.toContain(actions.t('hide'))
    hidden.wrapper.unmount()

    resetBuilderEditorStores()
    const twice = await mount(BuilderNodeActions, { node: 'again', sections: { form: FORM, again: FORM } })
    expect(named(twice.wrapper)).toContain(actions.t('remove'))
  })
})

describe('the settings pane', () => {
  it('says why it can only be moved', async () => {
    const { wrapper } = await mount(BuilderInspector)

    expect(wrapper.get('h2').text()).toBe(NAME)
    expect(wrapper.text()).toContain(inspector.t('locked.title'))
    expect(wrapper.text()).toContain(inspector.t('locked.description'))
  })

  it.each([
    ['anchor_hidden', '/sections/form/disabled'],
    ['anchor_repeated', '/sections/form'],
    ['section_not_accepted', '/sections/form/type'],
  ] as const)('says at the section why Django refused it: %s', async (code, path) => {
    const { wrapper, store } = await mount(BuilderInspector)
    api.routes({ [`${URL}/draft`]: failWith(400, makeBuilderDocumentInvalidError([
      makeBuilderProblem({ document: CONTACT, path, code, message: 'The contact_form section.', params: { type: 'contact_form', template: 'contact' } }),
    ])) })

    store.move(CONTACT, 'form', 0)
    await useBuilderAutosaveStore().settle([CONTACT])
    await flushPromises()

    expect(wrapper.text()).toContain(labels.problems[code].replace('{name}', NAME))
    expect(wrapper.text()).not.toContain('The contact_form section.')
  })
})

describe('the preview', () => {
  it('says that the page lacks it, which no section can show', async () => {
    const { wrapper, store } = await mount(BuilderCanvas, { props: { documentKey: CONTACT } })
    api.routes({ [`${URL}/draft`]: failWith(400, makeBuilderDocumentInvalidError([
      makeBuilderProblem({ document: CONTACT, path: '/sections', code: 'anchor_missing', message: 'The contact_form section.', params: { type: 'contact_form', template: 'contact' } }),
    ])) })

    store.move(CONTACT, 'form', 0)
    await useBuilderAutosaveStore().settle([CONTACT])
    await flushPromises()

    expect(wrapper.text()).toContain(labels.problems.anchor_missing.replace('{name}', NAME))
  })
})

describe('starting again from the standard page', () => {
  const button = (label: string) => [...document.querySelectorAll('button')].find(node => node.textContent?.trim() === label)!

  it('puts the design\'s page in the draft as one change, which undo takes back', async () => {
    const { store, order } = await mount(BuilderPageSettings, { extra: { settings: { seoTitle: 'Επικοινωνία' } } })
    const before = store.opened[CONTACT]!.copy

    button(settings.t('startAgain.action')).click()
    await flushPromises()
    expect(document.querySelector('[role="dialog"]')!.textContent).toContain(settings.t('startAgain.description'))
    expect(order()).toEqual(['text', 'form'])
    button(settings.t('startAgain.confirm')).click()
    await flushPromises()

    expect(store.opened[CONTACT]!.copy).toEqual({ draft: { sections: { contact_form: FORM }, order: ['contact_form'] }, i18n: {} })
    expect(button(settings.t('startAgain.action')).disabled).toBe(true)
    // The button cannot take the focus back: the line that says where the page stands does.
    await vi.waitFor(() => expect(document.activeElement?.textContent?.trim()).toBe(settings.t('startAgain.already')))
    store.undo()
    expect(store.opened[CONTACT]!.copy).toEqual(before)
  })
})
