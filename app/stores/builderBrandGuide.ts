/** Where reading the store's brand guide (or its history) stands. */
export type BuilderBrandGuideStatus = 'idle' | 'loading' | 'ready' | 'error'

export type BuilderBrandGuideWriteResult
  = | { ok: true, guide: BrandGuide }
    | { ok: false, kind: 'conflict', conflict: BuilderRevisionConflict }
    | { ok: false, kind: 'validation', fieldErrors: DescribedFieldError[], error: unknown }
    | { ok: false, kind: 'error', error: unknown }

/** Whether a loaded brand guide has any saved content the AI assistant uses. */
export function brandGuideHasContent(guide: BrandGuide | undefined): boolean {
  if (!guide || typeof guide.revision !== 'number') return false
  if (guide.revision > 0) return true
  if (Array.isArray(guide.neverTranslate) && guide.neverTranslate.length > 0) return true
  if (!guide.languages || typeof guide.languages !== 'object') return false
  return Object.values(guide.languages).some(entry =>
    Boolean(entry?.about?.trim() || entry?.tone?.trim() || entry?.avoid?.trim() || entry?.examples?.some(example => example.trim())),
  )
}

/**
 * The store's brand guide, its revision history, and save / restore actions
 * for the page editor's Brand voice panel and AI assistant.
 *
 * Browser only, like the editor's other stores.
 */
export const useBuilderBrandGuideStore = defineStore('builderBrandGuide', () => {
  const guide = shallowRef<BrandGuide>()
  const status = ref<BuilderBrandGuideStatus>('idle')
  const saving = ref(false)
  const conflict = shallowRef<BuilderRevisionConflict>()

  const historyEntries = shallowRef<readonly BrandGuideHistoryEntry[]>([])
  const historyStatus = ref<BuilderBrandGuideStatus>('idle')
  const historyPage = ref(0)
  const historyPages = ref(0)
  const historyLoadingMore = ref(false)
  const historyHasMore = computed(() => historyPage.value < historyPages.value)

  const hasContent = computed(() => brandGuideHasContent(guide.value))

  /** Reads the store's brand guide (or empty revision 0 defaults). */
  async function load(): Promise<void> {
    if (!guide.value) status.value = 'loading'
    try {
      guide.value = await $api<BrandGuide>('/api/builder/brand-guide')
      conflict.value = undefined
      status.value = 'ready'
    }
    catch (error) {
      log.error({ action: 'builder:brand_guide_load', error })
      if (!guide.value) status.value = 'error'
    }
  }

  /** Loads the guide once when nothing has asked for it yet (used by Assistant). */
  async function ensureLoaded(): Promise<void> {
    if (status.value === 'idle') await load()
  }

  /** Reads the first page of the brand guide's history, newest first. */
  async function loadHistory(): Promise<void> {
    if (!historyEntries.value.length) historyStatus.value = 'loading'
    try {
      const first = await $api<PaginatedBrandGuideHistoryEntryList>('/api/builder/brand-guide/history')
      historyEntries.value = first.results
      historyPage.value = 1
      historyPages.value = first.totalPages ?? 1
      historyStatus.value = 'ready'
    }
    catch (error) {
      log.error({ action: 'builder:brand_guide_history_load', error })
      historyStatus.value = 'error'
    }
  }

  /** Reads the next page of older history entries. */
  async function moreHistory(): Promise<void> {
    if (!historyHasMore.value || historyLoadingMore.value) return
    historyLoadingMore.value = true
    try {
      const next = await $api<PaginatedBrandGuideHistoryEntryList>('/api/builder/brand-guide/history', {
        query: { page: historyPage.value + 1 },
      })
      historyEntries.value = [...historyEntries.value, ...next.results]
      historyPage.value += 1
    }
    catch (error) {
      log.error({ action: 'builder:brand_guide_history_more', error })
      historyStatus.value = 'error'
    }
    finally {
      historyLoadingMore.value = false
    }
  }

  /** Reads one historical snapshot for the panel's read-only preview. */
  async function readSnapshot(id: number): Promise<BrandGuide> {
    return await $api<BrandGuide>(`/api/builder/brand-guide/history/${id}`)
  }

  function classifyWriteError(error: unknown): Exclude<BuilderBrandGuideWriteResult, { ok: true }> {
    const body = apiErrorBodyOf(error)
    if (body?.code === 'revision_conflict') {
      const parsed = zBuilderRevisionConflict.safeParse(body)
      if (parsed.success) {
        conflict.value = parsed.data
        return { ok: false, kind: 'conflict', conflict: parsed.data }
      }
    }
    const fieldErrors = apiFieldErrorsOf(body)
    if (fieldErrors.length > 0) {
      return { ok: false, kind: 'validation', fieldErrors, error }
    }
    return { ok: false, kind: 'error', error }
  }

  /** Saves the brand guide against the loaded revision (`If-Match`). */
  async function save(payload: BrandGuideWriteRequest): Promise<BuilderBrandGuideWriteResult> {
    const current = guide.value
    if (!current) return { ok: false, kind: 'error', error: new Error('Brand guide not loaded') }
    saving.value = true
    try {
      const saved = await $api<BrandGuide>('/api/builder/brand-guide', {
        method: 'PUT',
        headers: { 'If-Match': String(current.revision) },
        body: payload,
      })
      guide.value = saved
      conflict.value = undefined
      if (historyStatus.value !== 'idle') void loadHistory()
      return { ok: true, guide: saved }
    }
    catch (error) {
      const classified = classifyWriteError(error)
      if (classified.kind === 'error') log.error({ action: 'builder:brand_guide_save', error })
      return classified
    }
    finally {
      saving.value = false
    }
  }

  /** Restores a historical snapshot against the loaded revision (`If-Match`). */
  async function restore(id: number): Promise<BuilderBrandGuideWriteResult> {
    const current = guide.value
    if (!current) return { ok: false, kind: 'error', error: new Error('Brand guide not loaded') }
    saving.value = true
    try {
      const restored = await $api<BrandGuide>(`/api/builder/brand-guide/history/${id}/restore`, {
        method: 'POST',
        headers: { 'If-Match': String(current.revision) },
      })
      guide.value = restored
      conflict.value = undefined
      await loadHistory()
      return { ok: true, guide: restored }
    }
    catch (error) {
      const classified = classifyWriteError(error)
      if (classified.kind === 'error') log.error({ action: 'builder:brand_guide_restore', id, error })
      return classified
    }
    finally {
      saving.value = false
    }
  }

  function clearConflict(): void {
    conflict.value = undefined
  }

  return {
    guide,
    status,
    saving,
    conflict,
    hasContent,
    historyEntries,
    historyStatus,
    historyHasMore,
    historyLoadingMore,
    load,
    ensureLoaded,
    loadHistory,
    moreHistory,
    readSnapshot,
    save,
    restore,
    clearConflict,
  }
})
