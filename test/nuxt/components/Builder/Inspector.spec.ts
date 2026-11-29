import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { UApp } from '#components'
import BuilderInspector from '~/components/Builder/Inspector.vue'
import inspectorSource from '~/components/Builder/Inspector.vue?raw'
import labels from '~/builder/labels/el.json'
import { makeBuilderDocumentRow } from '~~/test/fixtures/builderDocument'
import { resetBuilderEditorStores } from '~~/test/helpers/builderEditor'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import type { BuilderSessionInfo } from '~~/shared/schemas/builderSession'

/**
 * The page editor's inspector: when the selected node needs a store feature
 * that is off for this store, it tells the staff member the block stays
 * hidden on the store (even with no refused save), offers to remove it, and
 * links to the store admin when the store answers a `turnOnUrl` and the
 * staff member may edit.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

// Avoid booting the full builder page shell on route navigation: only the query matters here.
vi.mock('~/pages/_builder.vue', () => ({ default: defineComponent({ render: () => null }) }))

const texts = componentTexts(inspectorSource, 'Inspector.vue')
const FEATURES_URL = '/api/builder/features'
const TURN_ON_URL = 'https://api.webside.gr/el/admin/extra_settings/setting/12/change/'
const DOC_URL = `/api/builder/documents/${encodeURIComponent('template:home')}`

const HOME = {
  ...makeBuilderDocumentRow(),
  draft: {
    sections: {
      loyalty: { type: 'loyalty_hero@1', settings: {} },
    },
    order: ['loyalty'],
  },
  i18n: {},
  draftCatalogueHash: 'h',
}

async function mountInspector(role: BuilderSessionInfo['staff']['role'] = 'admin') {
  const editorStore = useBuilderEditorStore()
  editorStore.role = role
  await editorStore.open('template:home')
  const wrapper = await mountSuspended(defineComponent({
    render: () => h(UApp, null, { default: () => h(BuilderInspector) }),
  }), { route: '/_builder?node=template:home/loyalty' })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  resetBuilderEditorStores()
  clearNuxtData()
  setTenant()
  api.routes({
    '/api/builder/documents': [makeBuilderDocumentRow()],
    [DOC_URL]: HOME,
    [FEATURES_URL]: { features: { loyalty: { on: false, turnOnUrl: null } } },
  })
})

afterEach(() => {
  setTenant()
})

describe('BuilderInspector', () => {
  it('shows the feature-off alert with Remove when the selected node feature is off and there is no save problem', async () => {
    setTenantFeatures({ loyalty: false })
    const wrapper = await mountInspector('admin')

    expect(useBuilderAutosaveStore().saves).toEqual({})
    expect(wrapper.text()).toContain(texts.t('featureOff.title', { feature: labels.features.loyalty }))
    expect(wrapper.text()).toContain(texts.t('featureOff.description'))

    const removeButton = wrapper.findAll('button').find(button => button.text() === texts.t('featureOff.remove'))
    expect(removeButton).toBeDefined()
    await removeButton!.trigger('click')
    await flushPromises()

    expect(useBuilderEditorStore().opened['template:home']!.copy.draft.order).toEqual([])
  })

  it('shows no alert when the selected node feature is on', async () => {
    setTenantFeatures({ loyalty: true })
    const wrapper = await mountInspector('admin')

    expect(wrapper.text()).not.toContain(texts.t('featureOff.title', { feature: labels.features.loyalty }))
    expect(wrapper.findAll('button').find(button => button.text() === texts.t('featureOff.remove'))).toBeUndefined()
    expect(api.callsTo(FEATURES_URL)).toHaveLength(0)
  })

  it('shows the turn-on action when /api/builder/features answers a turnOnUrl and the person may edit', async () => {
    setTenantFeatures({ loyalty: false })
    api.routes({
      '/api/builder/documents': [makeBuilderDocumentRow()],
      [DOC_URL]: HOME,
      [FEATURES_URL]: { features: { loyalty: { on: false, turnOnUrl: TURN_ON_URL } } },
    })

    const wrapper = await mountInspector('admin')

    await vi.waitFor(() => {
      const turnOnLink = wrapper.findAll('a').find(link => link.text().includes(texts.t('featureOff.turnOn', { feature: labels.features.loyalty })))
      expect(turnOnLink).toBeDefined()
      expect(turnOnLink!.attributes('href')).toBe(TURN_ON_URL)
      expect(turnOnLink!.attributes('target')).toBe('_blank')
    })
    expect(wrapper.text()).toContain(texts.t('featureOff.descriptionTurnOn'))
    expect(api.callsTo(FEATURES_URL)).toHaveLength(1)
  })

  it('hides the turn-on action when /api/builder/features answers no turnOnUrl', async () => {
    setTenantFeatures({ loyalty: false })
    const wrapper = await mountInspector('admin')

    expect(api.callsTo(FEATURES_URL)).toHaveLength(1)
    expect(wrapper.text()).toContain(texts.t('featureOff.description'))
    expect(wrapper.findAll('a').find(link => link.text().includes(texts.t('featureOff.turnOn', { feature: labels.features.loyalty })))).toBeUndefined()
  })

  it('hides the turn-on and remove actions and does not fetch /api/builder/features when the person may not edit', async () => {
    setTenantFeatures({ loyalty: false })
    api.routes({
      '/api/builder/documents': [makeBuilderDocumentRow()],
      [DOC_URL]: HOME,
      [FEATURES_URL]: { features: { loyalty: { on: false, turnOnUrl: TURN_ON_URL } } },
    })

    const wrapper = await mountInspector('staff')

    expect(wrapper.text()).toContain(texts.t('featureOff.title', { feature: labels.features.loyalty }))
    expect(wrapper.text()).toContain(texts.t('featureOff.description'))
    expect(wrapper.findAll('button').find(button => button.text() === texts.t('featureOff.remove'))).toBeUndefined()
    expect(wrapper.findAll('a').find(link => link.text().includes(texts.t('featureOff.turnOn', { feature: labels.features.loyalty })))).toBeUndefined()
    expect(api.callsTo(FEATURES_URL)).toHaveLength(0)
  })
})
