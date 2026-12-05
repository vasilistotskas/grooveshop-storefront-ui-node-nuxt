import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { UApp } from '#components'
import BuilderPageSettings from '~/components/Builder/PageSettings.vue'
import pageSettingsSource from '~/components/Builder/PageSettings.vue?raw'
import { makeBuilderDocumentRow } from '~~/test/fixtures/builderDocument'
import { failWith } from '~~/test/helpers/api'
import { resetBuilderEditorStores } from '~~/test/helpers/builderEditor'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The page settings panel: deleting a custom page refused with `page_in_use`
 * names the linking documents in the toast by their editor labels; a refusal
 * without linking documents keeps Django's own message.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

// Avoid booting the full builder page shell on route navigation: only the query matters here.
vi.mock('~/pages/_builder.vue', () => ({ default: defineComponent({ render: () => null }) }))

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
    const refusal = {
      detail: 'The document is not valid.',
      code: 'invalid_document',
      errors: [{
        document: PAGE_KEY,
        path: '',
        code: 'page_in_use',
        message: 'Other pages or menus link to this page.',
        params: { documents: 'group:header,template:home' },
      }],
    }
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
    const refusal = {
      detail: 'The document is not valid.',
      code: 'invalid_document',
      errors: [{
        document: PAGE_KEY,
        path: '',
        code: 'page_in_use',
        message,
        params: null,
      }],
    }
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
