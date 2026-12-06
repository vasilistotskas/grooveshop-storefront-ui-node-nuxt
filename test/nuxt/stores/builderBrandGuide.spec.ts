import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import { useBuilderBrandGuideStore } from '~/stores/builderBrandGuide'
import { makeBrandGuide, makeBrandGuideHistoryEntry, makeBrandGuideHistoryList, makeEmptyBrandGuide } from '~~/test/fixtures/brandGuide'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const GUIDE_URL = '/api/builder/brand-guide'
const HISTORY_URL = '/api/builder/brand-guide/history'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('useBuilderBrandGuideStore', () => {
  it('ignores a late GET whose revision is lower than the held guide', async () => {
    const initial = makeBrandGuide({ revision: 4 })
    const saved = makeBrandGuide({
      revision: 5,
      languages: {
        ...initial.languages,
        el: { ...initial.languages.el!, tone: 'Saved revision 5.' },
      },
    })
    const stale = makeBrandGuide({
      revision: 4,
      languages: {
        ...initial.languages,
        el: { ...initial.languages.el!, tone: 'Stale revision 4.' },
      },
    })

    let resolveLateGet!: (value: typeof stale) => void
    let getCount = 0
    api.routes({
      [GUIDE_URL]: (_url: string, options?: { method?: string }) => {
        if (options?.method === 'PUT') return saved
        getCount += 1
        if (getCount === 1) return initial
        return new Promise<typeof stale>((resolve) => {
          resolveLateGet = resolve
        })
      },
    })

    const store = useBuilderBrandGuideStore()
    await store.load()
    expect(store.guide?.revision).toBe(4)

    // Start a GET that will resolve after a save bumps the revision to 5.
    const lateLoad = store.load()
    const result = await store.save({
      formOfAddress: saved.formOfAddress,
      neverTranslate: saved.neverTranslate,
      languages: saved.languages,
    })
    expect(result.ok).toBe(true)
    expect(store.guide?.revision).toBe(5)

    resolveLateGet(stale)
    await lateLoad

    expect(store.guide?.revision).toBe(5)
    expect(store.guide?.languages.el?.tone).toBe('Saved revision 5.')
    expect(store.status).toBe('ready')
  })

  it('discards a moreHistory response arriving after loadHistory restarted', async () => {
    const page1Old = makeBrandGuideHistoryList(
      [makeBrandGuideHistoryEntry({ id: 10, revision: 2 })],
      { page: 1, totalPages: 2 },
    )
    const page2Stale = makeBrandGuideHistoryList(
      [makeBrandGuideHistoryEntry({ id: 9, revision: 1 })],
      { page: 2, totalPages: 2 },
    )
    const page1Fresh = makeBrandGuideHistoryList(
      [makeBrandGuideHistoryEntry({ id: 11, revision: 3 })],
      { page: 1, totalPages: 2 },
    )

    let resolvePage2!: (value: typeof page2Stale) => void
    let page1Calls = 0
    api.routes({
      [HISTORY_URL]: (_url: string, options?: { query?: { page?: number } }) => {
        if (options?.query?.page === 2) {
          return new Promise<typeof page2Stale>((resolve) => {
            resolvePage2 = resolve
          })
        }
        page1Calls += 1
        return page1Calls === 1 ? page1Old : page1Fresh
      },
    })

    const store = useBuilderBrandGuideStore()
    await store.loadHistory()
    expect(store.historyEntries.map(entry => entry.id)).toEqual([10])
    expect(store.historyHasMore).toBe(true)

    // Start loading page 2, then refresh from page 1 before page 2 settles.
    const pendingMore = store.moreHistory()
    await store.loadHistory()
    expect(store.historyEntries.map(entry => entry.id)).toEqual([11])
    expect(store.historyHasMore).toBe(true)

    resolvePage2(page2Stale)
    await pendingMore

    expect(store.historyEntries.map(entry => entry.id)).toEqual([11])
    expect(store.historyHasMore).toBe(true)
    expect(store.historyLoadingMore).toBe(false)
  })
})

describe('the working copy', () => {
  it('keeps the revision unsaved edits were made against when a refresh brings a newer one, so the save is a conflict', async () => {
    const mine = makeBrandGuide({ revision: 4 })
    const theirs = makeBrandGuide({
      revision: 5,
      languages: { ...mine.languages, el: { ...mine.languages.el!, avoid: 'Their change.' } },
    })
    let current = mine
    api.routes({
      [GUIDE_URL]: () => current,
    })
    const store = useBuilderBrandGuideStore()
    await store.load()
    store.form.languages.el!.tone = 'My edit.'

    current = theirs
    await store.load()

    expect(store.form.languages.el!.tone).toBe('My edit.')
    expect(store.dirty).toBe(true)
    await store.save({ formOfAddress: store.form.formOfAddress, neverTranslate: store.form.neverTranslate, languages: {} })
    expect(api.callsTo(GUIDE_URL).find(call => call.options?.method === 'PUT')?.options).toEqual(
      expect.objectContaining({ headers: { 'If-Match': '4' } }),
    )
  })

  it('tells an edited list of examples from a saved example holding a line break', async () => {
    const saved = makeBrandGuide({ revision: 2 })
    api.routes({
      [GUIDE_URL]: makeBrandGuide({ revision: 2, languages: { ...saved.languages, el: { ...saved.languages.el!, examples: ['A\nB'] } } }),
    })
    const store = useBuilderBrandGuideStore()
    await store.load()
    store.form.languages.el!.examples = ['A', 'B']

    expect(store.dirty).toBe(true)
  })
})

describe('inUse', () => {
  it('is false until a guide is saved', async () => {
    api.routes({ '/api/builder/brand-guide': makeEmptyBrandGuide() })
    const store = useBuilderBrandGuideStore()
    await store.load()
    expect(store.inUse).toBe(false)
  })

  it('is true for a saved guide whose served languages hold nothing, whose form of address still reaches the prompt', async () => {
    api.routes({
      '/api/builder/brand-guide': makeEmptyBrandGuide({
        revision: 2,
        servedLanguages: ['el'],
        languages: { en: { about: 'English copy', tone: 'Warm', avoid: '', examples: [] } },
      }),
    })
    const store = useBuilderBrandGuideStore()
    await store.load()
    expect(store.inUse).toBe(true)
  })
})
