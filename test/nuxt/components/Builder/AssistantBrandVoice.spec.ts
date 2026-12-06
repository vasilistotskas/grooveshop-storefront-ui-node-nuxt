import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { UApp } from '#components'
import BuilderAssistant from '~/components/Builder/Assistant.vue'
import assistantSource from '~/components/Builder/Assistant.vue?raw'
import { makeBrandGuide, makeEmptyBrandGuide } from '~~/test/fixtures/brandGuide'
import { makeBuilderDocumentRow } from '~~/test/fixtures/builderDocument'
import { resetBuilderEditorStores } from '~~/test/helpers/builderEditor'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { setTenant } from '~~/test/helpers/tenant'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

vi.mock('~/pages/_builder.vue', () => ({ default: defineComponent({ render: () => null }) }))

const texts = componentTexts(assistantSource, 'Assistant.vue')
const GUIDE_URL = '/api/builder/brand-guide'
const DOC_URL = `/api/builder/documents/${encodeURIComponent('template:home')}`

const HOME = {
  ...makeBuilderDocumentRow(),
  draft: { sections: {}, order: [] },
  i18n: {},
  draftCatalogueHash: 'h',
}

async function mountAssistant() {
  const editor = useBuilderEditorStore()
  editor.role = 'admin'
  await editor.open('template:home')
  const assistant = useBuilderAssistantStore()
  assistant.open = true
  assistant.state = {
    available: true,
    settingsUrl: null,
    budget: { exhausted: false, resetsAt: '2026-12-31T00:00:00Z' },
  }
  const wrapper = await mountSuspended(defineComponent({
    render: () => h(UApp, null, { default: () => h(BuilderAssistant) }),
  }), { route: '/_builder' })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  resetBuilderEditorStores()
  clearNuxtData()
  setTenant()
})

afterEach(() => {
  setTenant()
})

describe('BuilderAssistant brand voice indicator', () => {
  it('shows the brand voice line with a link that opens the panel when the guide has content', async () => {
    api.routes({
      '/api/builder/documents': [makeBuilderDocumentRow()],
      [DOC_URL]: HOME,
      [GUIDE_URL]: makeBrandGuide({ revision: 2 }),
    })

    const wrapper = await mountAssistant()

    expect(wrapper.text()).toContain(texts.t('brandVoice.uses'))
    const openButton = wrapper.findAll('button').find(button => button.text().includes(texts.t('brandVoice.open')))
    expect(openButton).toBeDefined()

    await openButton!.trigger('click')
    await flushPromises()

    expect(useBuilderAssistantStore().open).toBe(false)
    await vi.waitFor(() => expect(useRoute().query.panel).toBe('brand-voice'))
  })

  it('shows the line for a saved guide whose served languages hold nothing: its form of address still reaches the assistant', async () => {
    api.routes({
      '/api/builder/documents': [makeBuilderDocumentRow()],
      [DOC_URL]: HOME,
      [GUIDE_URL]: makeEmptyBrandGuide({ revision: 3, languages: { el: { about: ' ', tone: '', avoid: '', examples: [] } } }),
    })

    const wrapper = await mountAssistant()

    expect(wrapper.text()).toContain(texts.t('brandVoice.uses'))
  })

  it('shows nothing when the brand guide has no content', async () => {
    api.routes({
      '/api/builder/documents': [makeBuilderDocumentRow()],
      [DOC_URL]: HOME,
      [GUIDE_URL]: makeEmptyBrandGuide(),
    })

    const wrapper = await mountAssistant()

    expect(wrapper.text()).not.toContain(texts.t('brandVoice.uses'))
  })
})
