import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { UApp } from '#components'
import BuilderPageSettings from '~/components/Builder/PageSettings.vue'
import BuilderInspector from '~/components/Builder/Inspector.vue'
import BuilderOutline from '~/components/Builder/Outline.vue'
import outlineSource from '~/components/Builder/Outline.vue?raw'
import pageSettingsSource from '~/components/Builder/PageSettings.vue?raw'
import { PAGE_ANCHORS, standardPageTypes, staticLayoutPageTypesFor } from '~~/shared/utils/staticLayoutRoutes'
import type { AnchoredPageType } from '~~/shared/utils/staticLayoutRoutes'
import { makeBuilderDocumentInvalidError, makeBuilderDocumentRow, makeBuilderProblem } from '~~/test/fixtures/builderDocument'
import { failWith } from '~~/test/helpers/api'
import { resetBuilderEditorStores } from '~~/test/helpers/builderEditor'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The page settings panel: deleting a custom page refused with `page_in_use`
 * names the linking documents in the toast by their editor labels; a refusal
 * without linking documents keeps Django's own message. And on every page of
 * every design, whatever the settings hold can be opened from the outline.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

// Avoid booting the full builder page shell on route navigation: only the query matters here.
vi.mock('~/pages/_builder.vue', () => ({ default: defineComponent({ render: () => null }) }))

const outline = componentTexts(outlineSource, 'Outline.vue')
const texts = componentTexts(pageSettingsSource, 'PageSettings.vue')
const PAGE_KEY = 'page:summer-sale'
const PAGE_URL = `/api/builder/documents/${encodeURIComponent(PAGE_KEY)}`

const PAGE = {
  ...makeBuilderDocumentRow({ key: PAGE_KEY }),
  draft: {
    sections: {},
    order: [],
  },
  i18n: {},
  draftCatalogueHash: 'h',
}

async function mountPageSettings() {
  const editorStore = useBuilderEditorStore()
  editorStore.role = 'admin'
  await editorStore.open(PAGE_KEY)
  let documentLabel!: (key: string) => string
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      documentLabel = useBuilderLabels().documentLabel
      return () => h(UApp, null, { default: () => h(BuilderPageSettings) })
    },
  }), { route: `/_builder?doc=${encodeURIComponent(PAGE_KEY)}`, attachTo: document.body })
  await flushPromises()
  return { wrapper, documentLabel }
}

function dialogButton(label: string): HTMLButtonElement {
  const found = [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(node => node.textContent?.trim() === label)
  if (!found) throw new Error(`Dialog button "${label}" not found`)
  return found
}

async function confirmDelete(wrapper: Awaited<ReturnType<typeof mountPageSettings>>['wrapper']): Promise<void> {
  await wrapper.findAll('button').find(button => button.text() === texts.t('delete.action'))!.trigger('click')
  await flushPromises()
  dialogButton(texts.t('delete.confirm')).click()
  await flushPromises()
}

beforeEach(() => {
  resetBuilderEditorStores()
  useToast().toasts.value = []
  clearNuxtData()
  setTenant()
})

afterEach(() => {
  setTenant()
})

describe('BuilderPageSettings', () => {
  it('names the linking documents by their editor labels when a delete is refused with page_in_use', async () => {
    const refusal = makeBuilderDocumentInvalidError([makeBuilderProblem({ document: PAGE_KEY, params: { documents: 'group:header,template:home' } })])
    api.routes({
      '/api/builder/documents': [makeBuilderDocumentRow({ key: PAGE_KEY })],
      [PAGE_URL]: (_url: string, options?: { method?: string }) => options?.method === 'DELETE' ? failWith(400, refusal)() : PAGE,
    })

    const { wrapper, documentLabel } = await mountPageSettings()
    const expectedReason = texts.t('delete.inUse', {
      documents: ['group:header', 'template:home'].map(documentLabel).join(', '),
    })

    await confirmDelete(wrapper)

    expect(useToast().toasts.value).toEqual([
      expect.objectContaining({
        id: 'builder:delete_page',
        title: texts.t('delete.failed'),
        description: expectedReason,
        color: 'error',
      }),
    ])
  })

  it('shows Django\'s message when a delete refusal carries no linking documents', async () => {
    const message = 'Η σελίδα δεν μπορεί να διαγραφεί.'
    const refusal = makeBuilderDocumentInvalidError([makeBuilderProblem({ document: PAGE_KEY, message, params: null })])
    api.routes({
      '/api/builder/documents': [makeBuilderDocumentRow({ key: PAGE_KEY })],
      [PAGE_URL]: (_url: string, options?: { method?: string }) => options?.method === 'DELETE' ? failWith(400, refusal)() : PAGE,
    })

    const { wrapper } = await mountPageSettings()

    await confirmDelete(wrapper)

    expect(useToast().toasts.value).toEqual([
      expect.objectContaining({
        id: 'builder:delete_page',
        title: texts.t('delete.failed'),
        description: message,
        color: 'error',
      }),
    ])
  })
})

describe.each(['test', 'webside', 'ekfyseosfyteias'])('the way to the page settings, in the design of %s', (schemaName) => {
  let unmount: (() => void) | undefined
  afterEach(() => {
    unmount?.()
    unmount = undefined
  })

  /** The outline and the settings pane on a page saved without sections, for a staff member of a role. */
  async function edit(key: string, role: 'admin' | 'staff' = 'admin') {
    setTenant({ schemaName })
    api.routes({
      '/api/builder/documents': [makeBuilderDocumentRow({ key })],
      [`/api/builder/documents/${encodeURIComponent(key)}`]: { ...PAGE, ...makeBuilderDocumentRow({ key }) },
    })
    const store = useBuilderEditorStore()
    store.role = role
    await store.open(key)
    const wrapper = await mountSuspended(defineComponent({
      render: () => h(UApp, null, { default: () => [h(BuilderOutline), h('aside', [h(BuilderInspector)])] }),
    }), { route: `/_builder?doc=${key}`, attachTo: document.body })
    await flushPromises()
    unmount = () => wrapper.unmount()
    const button = () => wrapper.findAll('nav button').find(node => node.text().startsWith('Ρυθμίσεις σελίδας'))
    const pane = async () => {
      await useRouter().replace({ query: { doc: key, panel: 'page' } })
      await flushPromises()
      return wrapper.get('aside')
    }
    return { store, wrapper, button, pane }
  }

  /** What the pane offers to set or do. */
  const offered = (pane: Awaited<ReturnType<Awaited<ReturnType<typeof edit>>['pane']>>) => ({
    texts: pane.findAll('input, textarea').length > 0,
    trail: pane.findAll('[role="switch"]').length > 0,
    standard: pane.findAll('button').some(node => node.text() === texts.t('startAgain.action')),
    none: pane.text().includes(texts.t('none')),
  })
  const label = ({ texts, trail, standard }: { texts: boolean, trail: boolean, standard: boolean }) =>
    texts ? outline.t(standard ? 'pageSettings.textsAndStandard' : 'pageSettings.texts') : trail ? outline.t(standard ? 'pageSettings.trailAndStandard' : 'pageSettings.trail') : standard ? outline.t('pageSettings.standard') : undefined

  it.each(staticLayoutPageTypesFor(schemaName))('is there on %s exactly when they hold something, and says what', async (page) => {
    for (const role of ['admin', 'staff'] as const) {
      resetBuilderEditorStores()
      const { button, pane } = await edit(`template:${page}`, role)
      const name = button()?.text()
      const holds = offered(await pane())

      expect(name, role).toBe(label(holds))
      expect(holds.none, role).toBe(!holds.texts && !holds.trail && !holds.standard)
      unmount!()
      unmount = undefined
    }
  })

  it('leave the trail out of the top of the page and bring it back', async () => {
    const { store, pane } = await edit('template:contact')
    const toggle = (await pane()).get('[role="switch"]')

    await toggle.trigger('click')
    expect(store.opened['template:contact']!.copy.draft.settings).toEqual({ hideTrail: true })
    await toggle.trigger('click')
    expect(store.opened['template:contact']!.copy.draft.settings).toBeUndefined()
  })

  it.each(Object.keys(PAGE_ANCHORS) as AnchoredPageType[])('leads from %s to its standard page', async (page) => {
    const key = `template:${page}`
    const { store, button, wrapper } = await edit(key)
    await button()!.trigger('click')
    await vi.waitFor(() => expect(wrapper.find('aside').text()).toContain(texts.t('startAgain.action')))
    store.change(key, { draft: { sections: { text: { type: 'rich_text@1', settings: {} } }, order: ['text'] }, i18n: {} })
    await flushPromises()

    await wrapper.findAll('aside button').find(node => node.text() === texts.t('startAgain.action'))!.trigger('click')
    await flushPromises()
    const hasTexts = builderPageSettingFields(key).length > 0
    expect(document.querySelector('[role="dialog"]')!.textContent).toContain(texts.t(hasTexts ? 'startAgain.description' : 'startAgain.descriptionWithoutTexts'))
    dialogButton(texts.t('startAgain.confirm')).click()
    await flushPromises()

    const { draft } = store.opened[key]!.copy
    expect(draft.order.map(id => builderBlockType(draft.sections[id]!))).toEqual(standardPageTypes(page, schemaName))
  })
})
