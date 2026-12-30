import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { UApp } from '#components'
import BuilderBrandVoicePanel from '~/components/Builder/BrandVoicePanel.vue'
import panelSource from '~/components/Builder/BrandVoicePanel.vue?raw'
import { makeBrandGuide, makeBrandGuideHistoryEntry, makeBrandGuideHistoryList } from '~~/test/fixtures/brandGuide'
import { failWith } from '~~/test/helpers/api'
import { resetBuilderEditorStores } from '~~/test/helpers/builderEditor'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { setTenant } from '~~/test/helpers/tenant'
import type { BuilderSessionInfo } from '~~/shared/schemas/builderSession'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const texts = componentTexts(panelSource, 'BrandVoicePanel.vue')

const GUIDE_URL = '/api/builder/brand-guide'
const HISTORY_URL = '/api/builder/brand-guide/history'

const CUSTOM_LIMITS = {
  maxAboutLength: 120,
  maxToneLength: 250,
  maxAvoidLength: 180,
  maxExamples: 2,
  maxExampleLength: 90,
  maxNeverTranslate: 5,
  maxNeverTranslateLength: 20,
}

const LOADED_GUIDE = makeBrandGuide({
  revision: 4,
  limits: CUSTOM_LIMITS,
})

const HISTORY_LIST = makeBrandGuideHistoryList([
  makeBrandGuideHistoryEntry({ id: 101, revision: 4, updatedBy: { id: 7, name: 'Maria Papadopoulou' }, updatedAt: '2026-12-01T10:00:00+02:00' }),
  makeBrandGuideHistoryEntry({ id: 100, revision: 3, updatedBy: { id: 9, name: 'Nikos Georgiou' }, updatedAt: '2026-11-30T09:00:00+02:00' }),
])

const SNAPSHOT_3 = makeBrandGuide({
  revision: 3,
  formOfAddress: 'informal',
  neverTranslate: ['GrooveShop', 'GrooveVolt'],
  languages: {
    el: {
      about: 'Παλαιότερη περιγραφή.',
      tone: 'Παλαιότερο ύφος.',
      avoid: 'Παλαιότερα προς αποφυγή.',
      examples: ['Παλιό παράδειγμα.'],
    },
    en: {
      about: 'Older about.',
      tone: 'Older tone.',
      avoid: 'Older avoid.',
      examples: ['Old example.'],
    },
  },
})

async function mountPanel(role: BuilderSessionInfo['staff']['role'] = 'admin') {
  const editorStore = useBuilderEditorStore()
  editorStore.role = role
  const wrapper = await mountSuspended(defineComponent({
    render: () => h(UApp, null, { default: () => h(BuilderBrandVoicePanel) }),
  }), { route: false })
  await flushPromises()
  return wrapper
}

function findButtonByText(root: { findAll: (selector: string) => Array<{ text: () => string, attributes: (name?: string) => Record<string, string> | string | undefined }> }, label: string) {
  return root.findAll('button').find(button => button.text().trim() === label)
}

beforeEach(() => {
  resetBuilderEditorStores()
  useToast().toasts.value = []
  clearNuxtData()
  setTenant()
  api.routes({
    [GUIDE_URL]: LOADED_GUIDE,
    [HISTORY_URL]: HISTORY_LIST,
    [`${HISTORY_URL}/100`]: SNAPSHOT_3,
    [`${HISTORY_URL}/100/restore`]: makeBrandGuide({ revision: 5, formOfAddress: 'informal', limits: CUSTOM_LIMITS }),
  })
})

afterEach(() => {
  setTenant()
})

describe('BuilderBrandVoicePanel', () => {
  it('renders the loaded guide and drives maxlength and counters from limits', async () => {
    const wrapper = await mountPanel('admin')

    expect(wrapper.text()).toContain('GrooveShop')
    expect(wrapper.text()).toContain('Ελληνικά')
    expect(wrapper.text()).toContain('English')

    const textareas = wrapper.findAll('textarea')
    expect(textareas).toHaveLength(3)
    expect(textareas[0]!.attributes('maxlength')).toBe('120')
    expect(textareas[1]!.attributes('maxlength')).toBe('250')
    expect(textareas[2]!.attributes('maxlength')).toBe('180')
    expect((textareas[0]!.element as HTMLTextAreaElement).value).toBe(LOADED_GUIDE.languages.el!.about)
    expect((textareas[1]!.element as HTMLTextAreaElement).value).toBe(LOADED_GUIDE.languages.el!.tone)
    expect((textareas[2]!.element as HTMLTextAreaElement).value).toBe(LOADED_GUIDE.languages.el!.avoid)

    // Counters come from limits, not hardcoded numbers.
    expect(wrapper.text()).toContain(`${LOADED_GUIDE.languages.el!.about!.length}/${CUSTOM_LIMITS.maxAboutLength}`)
    expect(wrapper.text()).toContain(`${LOADED_GUIDE.languages.el!.tone!.length}/${CUSTOM_LIMITS.maxToneLength}`)
    expect(wrapper.text()).toContain(`${LOADED_GUIDE.languages.el!.avoid!.length}/${CUSTOM_LIMITS.maxAvoidLength}`)
    expect(wrapper.text()).toContain(`1/${CUSTOM_LIMITS.maxExamples}`)
    expect(wrapper.text()).toContain(`1/${CUSTOM_LIMITS.maxNeverTranslate}`)

    const exampleInputs = wrapper.findAll('input[data-testid="brand-guide-example-input"]')
    expect(exampleInputs).toHaveLength(1)
    expect(exampleInputs[0]!.attributes('maxlength')).toBe('90')
    expect((exampleInputs[0]!.element as HTMLInputElement).value).toBe(LOADED_GUIDE.languages.el!.examples![0])
  })

  it('saves with the updated body and If-Match header and updates the revision', async () => {
    const saved = makeBrandGuide({
      revision: 5,
      limits: CUSTOM_LIMITS,
      languages: {
        ...LOADED_GUIDE.languages,
        el: {
          ...LOADED_GUIDE.languages.el!,
          tone: 'Νέο φιλικό ύφος.',
        },
      },
    })
    api.routes({
      [GUIDE_URL]: (_url: string, options?: { method?: string }) => options?.method === 'PUT' ? saved : LOADED_GUIDE,
      [HISTORY_URL]: HISTORY_LIST,
    })

    const wrapper = await mountPanel('admin')
    const textareas = wrapper.findAll('textarea')
    await textareas[1]!.setValue('Νέο φιλικό ύφος.')

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    const putCalls = api.callsTo(GUIDE_URL).filter(call => call.options?.method === 'PUT')
    expect(putCalls).toHaveLength(1)
    expect(putCalls[0]!.options?.headers).toEqual({ 'If-Match': '4' })
    expect(putCalls[0]!.options?.body).toEqual({
      formOfAddress: 'formal',
      neverTranslate: ['GrooveShop'],
      languages: {
        el: {
          about: LOADED_GUIDE.languages.el!.about,
          tone: 'Νέο φιλικό ύφος.',
          avoid: LOADED_GUIDE.languages.el!.avoid,
          examples: LOADED_GUIDE.languages.el!.examples,
        },
        en: {
          about: LOADED_GUIDE.languages.en!.about,
          tone: LOADED_GUIDE.languages.en!.tone,
          avoid: LOADED_GUIDE.languages.en!.avoid,
          examples: LOADED_GUIDE.languages.en!.examples,
        },
      },
    })
    expect(useBuilderBrandGuideStore().guide?.revision).toBe(5)
  })

  it('opens the conflict modal on 409 and reloads the latest guide when loading theirs', async () => {
    let getCount = 0
    const latest = makeBrandGuide({
      revision: 6,
      limits: CUSTOM_LIMITS,
      languages: {
        ...LOADED_GUIDE.languages,
        el: { ...LOADED_GUIDE.languages.el!, tone: 'Η νέα αποθηκευμένη εκδοχή.' },
      },
    })
    api.routes({
      [GUIDE_URL]: (_url: string, options?: { method?: string }) => {
        if (options?.method === 'PUT') {
          return failWith(409, {
            detail: 'Someone else changed the brand guide since you opened it.',
            code: 'revision_conflict',
            currentRevision: 6,
            updatedBy: { id: 9, name: 'Nikos Georgiou' },
            updatedAt: '2026-12-01T11:30:00+02:00',
            agent: null,
          })()
        }
        getCount += 1
        return getCount === 1 ? LOADED_GUIDE : latest
      },
      [HISTORY_URL]: HISTORY_LIST,
    })

    const wrapper = await mountPanel('admin')
    await wrapper.findAll('textarea')[1]!.setValue('Το δικό μου ύφος.')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(document.body.textContent).toContain('Nikos Georgiou')
    expect(document.body.textContent).toContain(texts.t('conflict.loadTheirs'))

    const loadTheirsButton = [...document.body.querySelectorAll('button')].find(
      button => button.textContent?.trim() === texts.t('conflict.loadTheirs'),
    )
    expect(loadTheirsButton).toBeDefined()
    loadTheirsButton!.click()
    await flushPromises()

    expect(useBuilderBrandGuideStore().guide?.revision).toBe(6)
    expect((wrapper.findAll('textarea')[1]!.element as HTMLTextAreaElement).value).toBe('Η νέα αποθηκευμένη εκδοχή.')
  })

  it('shows per-field validation errors from 400 on their UFormField', async () => {
    api.routes({
      [GUIDE_URL]: (_url: string, options?: { method?: string }) => {
        if (options?.method === 'PUT') {
          return failWith(400, {
            code: 'tone_required',
            fields: {
              languages: {
                el: {
                  tone: [{ message: 'Το ύφος είναι υποχρεωτικό.', code: 'tone_required' }],
                },
              },
            },
          })()
        }
        return LOADED_GUIDE
      },
      [HISTORY_URL]: HISTORY_LIST,
    })

    const wrapper = await mountPanel('admin')
    await wrapper.findAll('textarea')[1]!.setValue('')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Το ύφος είναι υποχρεωτικό.')
    expect(document.body.textContent).not.toContain(texts.t('saveFailed'))
  })

  it('toasts a field error the form has no field for', async () => {
    api.routes({
      [GUIDE_URL]: (_url: string, options?: { method?: string }) => {
        if (options?.method === 'PUT') {
          return failWith(400, {
            code: 'unsupported_language',
            fields: { languages: { de: [{ message: 'Unsupported language.', code: 'unsupported_language' }] } },
          })()
        }
        return LOADED_GUIDE
      },
      [HISTORY_URL]: HISTORY_LIST,
    })

    const wrapper = await mountPanel('admin')
    await wrapper.findAll('textarea')[1]!.setValue('Νέο ύφος.')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(document.body.textContent).toContain(texts.t('saveFailed'))
  })

  it('offers Save only once the form differs from the saved guide', async () => {
    const wrapper = await mountPanel('admin')

    expect(findButtonByText(wrapper, texts.t('save'))?.attributes('disabled')).toBeDefined()
    expect(wrapper.text()).not.toContain(texts.t('unsaved'))
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(api.callsTo(GUIDE_URL).filter(call => call.options?.method === 'PUT')).toHaveLength(0)

    await wrapper.findAll('textarea')[1]!.setValue('Νέο ύφος.')

    expect(findButtonByText(wrapper, texts.t('save'))?.attributes('disabled')).toBeUndefined()
    expect(wrapper.text()).toContain(texts.t('unsaved'))
  })

  it('disables all controls and explains why in read-only mode (staff role)', async () => {
    const wrapper = await mountPanel('staff')

    expect(wrapper.text()).toContain(texts.t('readOnly.description'))

    for (const textarea of wrapper.findAll('textarea')) {
      expect(textarea.attributes('disabled')).toBeDefined()
    }
    const saveButton = findButtonByText(wrapper, texts.t('save'))
    expect(saveButton?.attributes('disabled')).toBeDefined()
    expect(wrapper.findAll('button').filter(button => button.attributes('aria-label')?.includes(texts.t('history.restore.action')))).toHaveLength(0)
  })

  it('lists history entries, previews a snapshot read-only, and restores with If-Match', async () => {
    const wrapper = await mountPanel('admin')

    expect(wrapper.text()).toContain('Maria Papadopoulou')
    expect(wrapper.text()).toContain('Nikos Georgiou')
    expect(wrapper.text()).toContain(texts.t('history.revision', { revision: 3 }))

    // View snapshot #100 (revision 3)
    const viewButton = wrapper.findAll('button').find(
      button => button.attributes('aria-label') === texts.t('history.viewOf', { revision: 3 }),
    )
    expect(viewButton).toBeDefined()
    await viewButton!.trigger('click')
    await flushPromises()

    expect(api.callsTo(`${HISTORY_URL}/100`)).toHaveLength(1)
    expect(document.body.textContent).toContain('Παλαιότερο ύφος.')
    expect(document.body.textContent).toContain('GrooveVolt')

    // Close preview modal
    const closeButton = [...document.body.querySelectorAll('button')].find(
      button => button.textContent?.trim() === texts.t('close'),
    )
    expect(closeButton).toBeDefined()
    closeButton!.click()
    await flushPromises()

    // Click Restore on snapshot #100
    const restoreButton = wrapper.findAll('button').find(
      button => button.attributes('aria-label') === texts.t('history.restore.of', { revision: 3 }),
    )
    expect(restoreButton).toBeDefined()
    await restoreButton!.trigger('click')
    await flushPromises()

    const confirmButton = [...document.body.querySelectorAll('button')].find(
      button => button.textContent?.trim() === texts.t('history.restore.confirm'),
    )
    expect(confirmButton).toBeDefined()
    confirmButton!.click()
    await flushPromises()

    const restoreCalls = api.callsTo(`${HISTORY_URL}/100/restore`)
    expect(restoreCalls).toHaveLength(1)
    expect(restoreCalls[0]!.options?.method).toBe('POST')
    expect(restoreCalls[0]!.options?.headers).toEqual({ 'If-Match': '4' })
    expect(useBuilderBrandGuideStore().guide?.revision).toBe(5)
  })

  it('keeps unsaved edits when unmounted and mounted again', async () => {
    const wrapper = await mountPanel('admin')
    await wrapper.findAll('textarea')[1]!.setValue('Επεξεργασία που δεν αποθηκεύτηκε.')
    expect(findButtonByText(wrapper, texts.t('save'))?.attributes('disabled')).toBeUndefined()

    wrapper.unmount()

    const remounted = await mountPanel('admin')
    expect((remounted.findAll('textarea')[1]!.element as HTMLTextAreaElement).value).toBe('Επεξεργασία που δεν αποθηκεύτηκε.')
    expect(findButtonByText(remounted, texts.t('save'))?.attributes('disabled')).toBeUndefined()
    expect(remounted.text()).toContain(texts.t('unsaved'))
  })

  it('keeps text typed while a save is pending and leaves the form dirty against the saved guide', async () => {
    const saved = makeBrandGuide({
      revision: 5,
      limits: CUSTOM_LIMITS,
      languages: {
        ...LOADED_GUIDE.languages,
        el: { ...LOADED_GUIDE.languages.el!, tone: 'Πρώτη αλλαγή.' },
      },
    })
    let resolvePut!: (value: typeof saved) => void
    api.routes({
      [GUIDE_URL]: (_url: string, options?: { method?: string }) => {
        if (options?.method === 'PUT') {
          return new Promise<typeof saved>((resolve) => {
            resolvePut = resolve
          })
        }
        return LOADED_GUIDE
      },
      [HISTORY_URL]: HISTORY_LIST,
    })

    const wrapper = await mountPanel('admin')
    await wrapper.findAll('textarea')[1]!.setValue('Πρώτη αλλαγή.')
    await wrapper.find('form').trigger('submit')

    // Type more while the PUT is still in flight.
    await wrapper.findAll('textarea')[1]!.setValue('Πρώτη αλλαγή και συνέχεια.')

    resolvePut(saved)
    await flushPromises()

    expect(useBuilderBrandGuideStore().guide?.revision).toBe(5)
    expect((wrapper.findAll('textarea')[1]!.element as HTMLTextAreaElement).value).toBe('Πρώτη αλλαγή και συνέχεια.')
    expect(wrapper.text()).toContain(texts.t('unsaved'))
    expect(findButtonByText(wrapper, texts.t('save'))?.attributes('disabled')).toBeUndefined()
  })

  it('leaves the form clean after a save with no edits during it', async () => {
    const saved = makeBrandGuide({
      revision: 5,
      limits: CUSTOM_LIMITS,
      languages: {
        ...LOADED_GUIDE.languages,
        el: { ...LOADED_GUIDE.languages.el!, tone: 'Νέο καθαρό ύφος.' },
      },
    })
    api.routes({
      [GUIDE_URL]: (_url: string, options?: { method?: string }) => options?.method === 'PUT' ? saved : LOADED_GUIDE,
      [HISTORY_URL]: HISTORY_LIST,
    })

    const wrapper = await mountPanel('admin')
    await wrapper.findAll('textarea')[1]!.setValue('Νέο καθαρό ύφος.')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(useBuilderBrandGuideStore().guide?.revision).toBe(5)
    expect(wrapper.text()).not.toContain(texts.t('unsaved'))
    expect(findButtonByText(wrapper, texts.t('save'))?.attributes('disabled')).toBeDefined()
  })

  it('toasts unplaced field messages even when a shown field error comes first', async () => {
    api.routes({
      [GUIDE_URL]: (_url: string, options?: { method?: string }) => {
        if (options?.method === 'PUT') {
          return failWith(400, {
            code: 'validation_error',
            fields: {
              languages: {
                el: {
                  tone: [{ message: 'Το ύφος είναι υποχρεωτικό.', code: 'tone_required' }],
                },
                de: [{ message: 'Unsupported language de.', code: 'unsupported_language' }],
              },
            },
          })()
        }
        return LOADED_GUIDE
      },
      [HISTORY_URL]: HISTORY_LIST,
    })

    const wrapper = await mountPanel('admin')
    await wrapper.findAll('textarea')[1]!.setValue('')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Το ύφος είναι υποχρεωτικό.')
    expect(useToast().toasts.value).toEqual([
      expect.objectContaining({
        id: 'builder:brand-guide-save',
        title: texts.t('saveFailed'),
        description: 'Unsupported language de.',
      }),
    ])
  })
})
