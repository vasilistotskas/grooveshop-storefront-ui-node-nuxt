import { zBuilderRevisionConflict } from '~~/shared/openapi/zod.gen'

/** Where reading the store's brand guide (or its history) stands. */
export type BuilderBrandGuideStatus = 'idle' | 'loading' | 'ready' | 'error'

export type BuilderBrandGuideWriteResult
  = | { ok: true, guide: BrandGuide }
    | { ok: false, kind: 'conflict', conflict: BuilderRevisionConflict }
    | { ok: false, kind: 'validation', fieldErrors: DescribedFieldError[], error: unknown }
    | { ok: false, kind: 'error', error: unknown }

export interface LanguageFormState {
  about: string
  tone: string
  avoid: string
  examples: string[]
}

export interface BrandGuideFormState {
  formOfAddress: FormOfAddressEnum
  neverTranslate: string[]
  languages: Record<string, LanguageFormState>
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

  const form = reactive<BrandGuideFormState>({
    formOfAddress: 'formal',
    neverTranslate: [],
    languages: {},
  })

  /**
   * The guide the form was filled from: what its edits are made against, and
   * the revision Save names in `If-Match`. It moves only when the form is
   * refilled or the person's own save lands, never with a refresh while the
   * form holds unsaved edits, so saving them after someone else's save is a
   * 409 conflict, never a silent overwrite.
   */
  const base = shallowRef<BrandGuide>()

  function hydrateForm(source: BrandGuide): void {
    form.formOfAddress = source.formOfAddress
    form.neverTranslate = [...source.neverTranslate]
    const nextLanguages: Record<string, LanguageFormState> = {}
    const codes = new Set([...source.servedLanguages, ...Object.keys(source.languages)])
    for (const code of codes) {
      const entry = source.languages[code]
      nextLanguages[code] = {
        about: entry?.about ?? '',
        tone: entry?.tone ?? '',
        avoid: entry?.avoid ?? '',
        examples: entry?.examples ? [...entry.examples] : [],
      }
    }
    form.languages = nextLanguages
    base.value = source
  }

  function sameList(left: readonly string[], right: readonly string[]): boolean {
    return left.length === right.length && left.every((item, index) => item === right[index])
  }

  /** Whether the form differs from `source`: what Save would change. */
  function formDiffersFrom(source: BrandGuide): boolean {
    if (form.formOfAddress !== source.formOfAddress) return true
    if (!sameList(form.neverTranslate, source.neverTranslate)) return true
    return Object.entries(form.languages).some(([code, entry]) => {
      const saved = source.languages[code]
      return entry.about !== (saved?.about ?? '')
        || entry.tone !== (saved?.tone ?? '')
        || entry.avoid !== (saved?.avoid ?? '')
        || !sameList(entry.examples.filter(example => example.trim() !== ''), saved?.examples ?? [])
    })
  }

  const dirty = computed(() => base.value !== undefined && formDiffersFrom(base.value))

  /**
   * Takes a guide the server answered. A form with unsaved edits keeps them,
   * and the revision they were made against (`base`); a clean form, or
   * `replaceForm` (the person chose the saved guide), refills from it.
   */
  function adopt(next: BrandGuide, options: { replaceForm?: boolean } = {}): void {
    guide.value = next
    if (!dirty.value || options.replaceForm) hydrateForm(next)
  }

  let historyGeneration = 0
  const historyEntries = shallowRef<readonly BrandGuideHistoryEntry[]>([])
  const historyStatus = ref<BuilderBrandGuideStatus>('idle')
  const historyPage = ref(0)
  const historyPages = ref(0)
  const historyLoadingMore = ref(false)
  const historyHasMore = computed(() => historyPage.value < historyPages.value)

  /**
   * Whether the AI tools write with the brand guide: the gateway puts every
   * saved guide (revision above 0) in the prompt, its form of address at
   * least (`brandGuideBlock`). Django refuses a guide without a tone for
   * each served language, so a saved guide has always held guidance.
   */
  const inUse = computed(() => (guide.value?.revision ?? 0) > 0)

  /** Reads the store's brand guide (or empty revision 0 defaults). */
  async function load(options: { replaceForm?: boolean } = {}): Promise<void> {
    if (!guide.value) status.value = 'loading'
    try {
      const fetched = await $api<BrandGuide>('/api/builder/brand-guide')
      if (guide.value && fetched.revision < guide.value.revision) return
      adopt(fetched, options)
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
    const generation = ++historyGeneration
    historyLoadingMore.value = false
    if (!historyEntries.value.length) historyStatus.value = 'loading'
    try {
      const first = await $api<PaginatedBrandGuideHistoryEntryList>('/api/builder/brand-guide/history')
      if (generation !== historyGeneration) return
      historyEntries.value = first.results
      historyPage.value = 1
      historyPages.value = first.totalPages ?? 1
      historyStatus.value = 'ready'
    }
    catch (error) {
      if (generation !== historyGeneration) return
      log.error({ action: 'builder:brand_guide_history_load', error })
      historyStatus.value = 'error'
    }
  }

  /** Reads the next page of older history entries. */
  async function moreHistory(): Promise<void> {
    if (!historyHasMore.value || historyLoadingMore.value) return
    const generation = historyGeneration
    historyLoadingMore.value = true
    try {
      const next = await $api<PaginatedBrandGuideHistoryEntryList>('/api/builder/brand-guide/history', {
        query: { page: historyPage.value + 1 },
      })
      if (generation !== historyGeneration) return
      historyEntries.value = [...historyEntries.value, ...next.results]
      historyPage.value += 1
    }
    catch (error) {
      if (generation !== historyGeneration) return
      log.error({ action: 'builder:brand_guide_history_more', error })
      historyStatus.value = 'error'
    }
    finally {
      if (generation === historyGeneration) historyLoadingMore.value = false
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

  /** Saves the brand guide against the revision the form was filled from (`If-Match`). */
  async function save(payload: BrandGuideWriteRequest): Promise<BuilderBrandGuideWriteResult> {
    const editedFrom = base.value
    if (!editedFrom) return { ok: false, kind: 'error', error: new Error('Brand guide not loaded') }
    saving.value = true
    try {
      const saved = await $api<BrandGuide>('/api/builder/brand-guide', {
        method: 'PUT',
        headers: { 'If-Match': String(editedFrom.revision) },
        body: payload,
      })
      // The person's own save: the form's edits are now made against it.
      // Text typed while it was on its way stays, and reads unsaved.
      guide.value = saved
      base.value = saved
      if (!formDiffersFrom(saved)) hydrateForm(saved)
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
      adopt(restored, { replaceForm: true })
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
    form,
    dirty,
    status,
    saving,
    conflict,
    inUse,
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
