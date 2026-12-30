import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import { useBuilderAutosaveStore } from '~/stores/builderAutosave'
import { useBuilderEditorStore } from '~/stores/builderEditor'
import { setNodeHidden } from '~/utils/builderWorkingCopy'
import { readBuilderRecovery } from '~/utils/builderRecovery'
import { failWith } from '~~/test/helpers/api'
import { makeBuilderDocumentInvalidError, makeBuilderDocumentRow, makeBuilderProblem } from '~~/test/fixtures/builderDocument'

/**
 * The editor's autosave: a change waits out the autosave delay, then the
 * whole working copy goes to the store against the revision it was made on.
 * Every outcome leaves the work somewhere: saved, kept for the next session,
 * or waiting on the staff member's choice.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const HOME = 'template:home'
const LIST = '/api/builder/documents'
const DETAIL = `/api/builder/documents/${encodeURIComponent(HOME)}`
const DRAFT = `${DETAIL}/draft`

const draft = { sections: { hero: { type: 'hero_banner@1', settings: { heading: 'Γεια' } } }, order: ['hero'] }
const envelope = (revision: number, overrides: Record<string, unknown> = {}) => ({
  key: HOME,
  kind: 'template',
  draftRevision: revision,
  updatedAt: '2026-11-02T10:00:00+02:00',
  updatedBy: null,
  agent: null,
  publishedVersion: 1,
  hasUnpublishedChanges: false,
  draft,
  i18n: {},
  draftCatalogueHash: 'h',
  ...overrides,
})
const row = makeBuilderDocumentRow({ key: HOME })

const saves = () => api.callsTo(DRAFT)

async function openHome() {
  const editor = useBuilderEditorStore()
  editor.role = 'admin'
  await editor.open(HOME)
  return editor
}

/** Hides the hero: a change the editor records and hands to the autosave. */
function changeOnce(editor: ReturnType<typeof useBuilderEditorStore>, hidden = true) {
  editor.change(HOME, setNodeHidden(editor.opened[HOME]!.copy, 'hero', hidden))
}

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  vi.setSystemTime(new Date('2026-11-02T12:00:00Z'))
  api.routes({ [LIST]: [row], [DETAIL]: envelope(3), [DRAFT]: (_url: string, options: { body: unknown }) => envelope(4, { draft: (options.body as { draft: unknown }).draft }) })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('the autosave', () => {
  it('waits for the editor to be still, then saves the whole working copy against its revision', async () => {
    const editor = await openHome()
    const autosave = useBuilderAutosaveStore()

    changeOnce(editor)
    expect(autosave.stateOf(HOME)).toBe('pending')
    await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_DELAY_MS - 1)
    expect(saves()).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(1)

    expect(saves()).toHaveLength(1)
    expect(saves()[0]!.options).toMatchObject({ method: 'PUT', headers: { 'If-Match': '3' }, body: editor.opened[HOME]!.copy })
    expect(autosave.stateOf(HOME)).toBe('saved')
    expect(editor.opened[HOME]!.meta.draftRevision).toBe(4)
  })

  it('saves a burst of changes once', async () => {
    const editor = await openHome()

    changeOnce(editor, true)
    await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_DELAY_MS / 2)
    changeOnce(editor, false)
    await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_DELAY_MS / 2)
    changeOnce(editor, true)
    await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_DELAY_MS)

    expect(saves()).toHaveLength(1)
  })

  it('stops on someone else\'s save, and keeps mine on request against their revision', async () => {
    const editor = await openHome()
    const autosave = useBuilderAutosaveStore()
    api.routes({ [DRAFT]: failWith(409, { code: 'revision_conflict', detail: 'x', currentRevision: 7, updatedBy: { id: 9, name: 'Nikos' }, updatedAt: '2026-11-02T11:00:00+02:00', agent: null }) })

    changeOnce(editor)
    await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_DELAY_MS)

    expect(autosave.stateOf(HOME)).toBe('conflict')
    expect(autosave.conflict).toMatchObject({ key: HOME, currentRevision: 7, updatedBy: { name: 'Nikos' } })
    changeOnce(editor, false)
    await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_DELAY_MS * 2)
    expect(saves()).toHaveLength(1)

    api.routes({ [DRAFT]: () => envelope(8) })
    await autosave.keepMine(HOME)

    expect(saves().at(-1)!.options.headers).toEqual({ 'If-Match': '7' })
    expect(autosave.stateOf(HOME)).toBe('saved')
  })

  it('takes a conflict learned from another request as the conflict of the document, and refuses a body that is not one', async () => {
    await openHome()
    const autosave = useBuilderAutosaveStore()

    expect(autosave.reportConflict(HOME, { code: 'revision_conflict', currentRevision: 7 })).toBe(false)
    expect(autosave.stateOf(HOME)).toBe('saved')

    const body = { code: 'revision_conflict', detail: 'x', currentRevision: 7, updatedBy: { id: 9, name: 'Nikos' }, updatedAt: '2026-11-02T11:00:00+02:00', agent: null }
    expect(autosave.reportConflict(HOME, body)).toBe(true)
    expect(autosave.stateOf(HOME)).toBe('conflict')
    expect(autosave.conflict).toMatchObject({ key: HOME, currentRevision: 7, updatedBy: { name: 'Nikos' } })
  })

  it('says which problems Django found when it refuses the document', async () => {
    const editor = await openHome()
    const autosave = useBuilderAutosaveStore()
    const errors = [makeBuilderProblem({ path: '/sections/hero/settings/heading', code: 'invalid_settings', message: 'Too long.', document: null, params: null })]
    api.routes({ [DRAFT]: failWith(400, makeBuilderDocumentInvalidError(errors)) })

    changeOnce(editor)
    await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_DELAY_MS)

    expect(autosave.saves[HOME]).toMatchObject({ state: 'invalid', problems: errors })
  })

  describe('keeping a change that no save took', () => {
    const conflict = { code: 'revision_conflict', detail: 'x', currentRevision: 7, updatedBy: { id: 9, name: 'Nikos' }, updatedAt: '2026-11-02T11:00:00+02:00', agent: null }
    const kept = () => readBuilderRecovery(useRequestURL().host, HOME)

    it.each([
      ['someone else saved first', 'conflict', () => failWith(409, conflict)],
      ['Django refuses the document', 'invalid', () => failWith(400, makeBuilderDocumentInvalidError([]))],
    ])('keeps it in this browser when %s', async (_name, state, answer) => {
      const editor = await openHome()
      api.routes({ [DRAFT]: answer() })

      changeOnce(editor)
      await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_DELAY_MS)

      expect(useBuilderAutosaveStore().stateOf(HOME)).toBe(state)
      expect(kept()?.copy).toEqual(editor.opened[HOME]!.copy)
    })

    it('keeps it when another request learned of the conflict', async () => {
      const editor = await openHome()
      changeOnce(editor)

      useBuilderAutosaveStore().reportConflict(HOME, conflict)

      expect(kept()?.copy).toEqual(editor.opened[HOME]!.copy)
    })

    it.each([
      ['a conflict', () => failWith(409, conflict)],
      ['a session that has ended', () => failWith(401)],
    ])('keeps what is changed while saving waits on %s', async (_name, answer) => {
      const editor = await openHome()
      api.routes({ [DRAFT]: answer() })
      changeOnce(editor)
      await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_DELAY_MS)

      changeOnce(editor, false)

      expect(kept()?.copy).toEqual(editor.opened[HOME]!.copy)
      expect(saves()).toHaveLength(1)
    })

    it('forgets it when the staff member takes the other copy', async () => {
      const editor = await openHome()
      api.routes({ [DRAFT]: failWith(409, conflict) })
      changeOnce(editor)
      await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_DELAY_MS)

      useBuilderAutosaveStore().settled(HOME)

      expect(kept()).toBeUndefined()
    })
  })

  it('keeps the changes in this browser when the session has ended', async () => {
    const editor = await openHome()
    const autosave = useBuilderAutosaveStore()
    api.routes({ [DRAFT]: failWith(401) })

    changeOnce(editor)
    await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_DELAY_MS)

    expect(autosave.stateOf(HOME)).toBe('signedOut')
    expect(readBuilderRecovery(useRequestURL().host, HOME)).toEqual({
      revision: 3,
      copy: editor.opened[HOME]!.copy,
      keptAt: '2026-11-02T12:00:01.000Z',
    })
  })

  it.each([
    ['the store cannot be reached', () => {
      throw new TypeError('Failed to fetch')
    }],
    ['Django cannot check the save', failWith(503, { code: 'storefront_unavailable', detail: 'x' })],
    ['the store answers a server error', failWith(502)],
  ])('tries again, waiting longer each time, when %s; then saves and forgets the kept copy', async (_case, failure) => {
    const editor = await openHome()
    const autosave = useBuilderAutosaveStore()
    api.routes({ [DRAFT]: failure })

    changeOnce(editor)
    await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_DELAY_MS)
    expect(autosave.stateOf(HOME)).toBe('retrying')
    expect(readBuilderRecovery(useRequestURL().host, HOME)).toBeDefined()
    await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_RETRY_MS[0])
    expect(saves()).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_RETRY_MS[0])
    expect(saves()).toHaveLength(2)

    api.routes({ [DRAFT]: () => envelope(4) })
    await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_RETRY_MS[1])

    expect(saves()).toHaveLength(3)
    expect(autosave.stateOf(HOME)).toBe('saved')
    expect(readBuilderRecovery(useRequestURL().host, HOME)).toBeUndefined()
  })

  it('takes a save that gets no answer within the request timeout as unanswered, and tries again', async () => {
    const editor = await openHome()
    const autosave = useBuilderAutosaveStore()
    // A request that gets no answer: ofetch rejects it once its `timeout`
    // runs out, and without one it never settles.
    api.routes({ [DRAFT]: (_url: string, options: { timeout?: number }) => new Promise((_resolve, reject) => {
      if (options.timeout) setTimeout(() => reject(new TypeError('The operation was aborted due to timeout')), options.timeout)
    }) })

    changeOnce(editor)
    await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_DELAY_MS)
    expect(autosave.stateOf(HOME)).toBe('saving')
    await vi.advanceTimersByTimeAsync(BUILDER_SAVE_TIMEOUT_MS)

    expect(autosave.stateOf(HOME)).toBe('retrying')
    api.routes({ [DRAFT]: () => envelope(4) })
    await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_RETRY_MS[0])
    expect(saves()).toHaveLength(2)
    expect(autosave.stateOf(HOME)).toBe('saved')
  })

  it('stops after every wait, keeps the changes, and tries again on request', async () => {
    const editor = await openHome()
    const autosave = useBuilderAutosaveStore()
    api.routes({ [DRAFT]: failWith(502) })

    changeOnce(editor)
    await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_DELAY_MS + BUILDER_AUTOSAVE_RETRY_MS.reduce((total, wait) => total + wait, 0))

    expect(saves()).toHaveLength(BUILDER_AUTOSAVE_RETRY_MS.length + 1)
    expect(autosave.stateOf(HOME)).toBe('failed')
    expect(readBuilderRecovery(useRequestURL().host, HOME)).toBeDefined()
    await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_RETRY_MS.at(-1)! * 2)
    expect(saves()).toHaveLength(BUILDER_AUTOSAVE_RETRY_MS.length + 1)

    api.routes({ [DRAFT]: () => envelope(4) })
    autosave.retry()
    await vi.advanceTimersByTimeAsync(0)

    expect(autosave.stateOf(HOME)).toBe('saved')
  })

  it('does not try again a refusal no retry changes', async () => {
    const editor = await openHome()
    const autosave = useBuilderAutosaveStore()
    api.routes({ [DRAFT]: failWith(403, { detail: 'x' }) })

    changeOnce(editor)
    await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_DELAY_MS + BUILDER_AUTOSAVE_RETRY_MS[0])

    expect(saves()).toHaveLength(1)
    expect(autosave.stateOf(HOME)).toBe('failed')
  })

  it('saves what waits right away when the page is left, with a request that outlives it', async () => {
    const editor = await openHome()

    changeOnce(editor)
    useBuilderAutosaveStore().flush()
    await vi.advanceTimersByTimeAsync(0)

    expect(saves()).toHaveLength(1)
    expect(saves()[0]!.options.keepalive).toBe(true)
  })

  describe('the revisions a publish, schedule or share names', () => {
    const CONFLICT = { code: 'revision_conflict', detail: 'x', currentRevision: 7, updatedBy: { id: 9, name: 'Nikos' }, updatedAt: '2026-11-02T11:00:00+02:00', agent: null }
    const reviewed = (editor: ReturnType<typeof useBuilderEditorStore>) => editor.revisionsOf([HOME])

    it('reads each document\'s revision after its own pending save landed, so the person\'s changes count as reviewed', async () => {
      const editor = await openHome()
      const autosave = useBuilderAutosaveStore()
      changeOnce(editor)

      expect(reviewed(editor)).toEqual({ [HOME]: 3 })
      await autosave.settle([HOME])

      expect(reviewed(editor)).toEqual({ [HOME]: 4 })
    })

    it('refuses to name a document the editor has not opened: it was never reviewed', async () => {
      const editor = await openHome()

      expect(() => editor.revisionsOf([HOME, 'template:about'])).toThrow('template:about is not open')
    })

    it('gives the conflict dialog the document that moved since it was reviewed', async () => {
      const editor = await openHome()
      const autosave = useBuilderAutosaveStore()
      const sent = reviewed(editor)
      api.routes({ [LIST]: [row], [DETAIL]: envelope(7, { updatedBy: { id: 9, name: 'Nikos' } }) })

      expect(await autosave.reportReviewConflict(sent, Object.assign(new Error('Conflict'), { status: 409, data: CONFLICT }))).toBe(true)

      expect(autosave.stateOf(HOME)).toBe('conflict')
      expect(autosave.conflict).toMatchObject({ key: HOME, currentRevision: 7, updatedBy: { name: 'Nikos' } })
    })

    it('puts every document that moved into the conflict state, each with its own revision and saver', async () => {
      const HEADER = 'group:header'
      const headerDetail = `/api/builder/documents/${encodeURIComponent(HEADER)}`
      const headerEnvelope = (revision: number, overrides: Record<string, unknown> = {}) =>
        envelope(revision, { key: HEADER, kind: 'group', draft: { sections: {}, order: [] }, ...overrides })
      api.routes({ [LIST]: [row, makeBuilderDocumentRow({ key: HEADER, kind: 'group' })], [DETAIL]: envelope(3), [headerDetail]: headerEnvelope(2) })
      const editor = await openHome()
      const autosave = useBuilderAutosaveStore()
      const sent = editor.revisionsOf([HOME, HEADER])
      api.routes({ [LIST]: [row], [DETAIL]: envelope(7), [headerDetail]: headerEnvelope(5, { updatedBy: { id: 4, name: 'Maria' }, agent: 'Claude' }) })

      expect(await autosave.reportReviewConflict(sent, Object.assign(new Error('Conflict'), { status: 409, data: CONFLICT }))).toBe(true)

      expect([autosave.stateOf(HOME), autosave.stateOf(HEADER)]).toEqual(['conflict', 'conflict'])
      expect(autosave.saves[HEADER]!.conflict).toMatchObject({ currentRevision: 5, updatedBy: { name: 'Maria' }, agent: 'Claude' })
      expect(editor.revisionsOf([HOME, HEADER])).toEqual(sent)
    })

    it('after a publish takes the new publish state and keeps the revision of the copy it holds', async () => {
      const editor = await openHome()
      api.routes({ [LIST]: [row], [DETAIL]: envelope(9, { publishedVersion: 2, hasUnpublishedChanges: true }) })

      await editor.refresh([HOME])

      expect(editor.opened[HOME]!.meta).toMatchObject({ draftRevision: 3, publishedVersion: 2, hasUnpublishedChanges: true })
      expect(editor.revisionsOf([HOME])).toEqual({ [HOME]: 3 })
    })

    it('leaves any other failure, and a conflict where nothing moved, to the caller', async () => {
      const editor = await openHome()
      const autosave = useBuilderAutosaveStore()
      const sent = reviewed(editor)

      expect(await autosave.reportReviewConflict(sent, Object.assign(new Error('Bad'), { status: 400, data: { code: 'revisions_mismatch' } }))).toBe(false)
      expect(await autosave.reportReviewConflict(sent, Object.assign(new Error('Conflict'), { status: 409, data: CONFLICT }))).toBe(false)
      expect(autosave.stateOf(HOME)).toBe('saved')
    })
  })

  describe('settling before a publish', () => {
    it('saves what waits now, without waiting out the delay, and answers that it is saved', async () => {
      const editor = await openHome()
      const autosave = useBuilderAutosaveStore()
      changeOnce(editor)

      const settled = await autosave.settle([HOME])

      expect(settled).toBe(true)
      expect(saves()).toHaveLength(1)
      expect(autosave.stateOf(HOME)).toBe('saved')
    })

    it('answers at once for documents with nothing to save', async () => {
      await openHome()

      expect(await useBuilderAutosaveStore().settle([HOME])).toBe(true)
      expect(saves()).toHaveLength(0)
    })

    it('answers that a document is not saved when Django refuses it', async () => {
      api.routes({ [LIST]: [row], [DETAIL]: envelope(3), [DRAFT]: failWith(400, makeBuilderDocumentInvalidError([makeBuilderProblem({ document: null, path: '/sections/hero', code: 'invalid', message: 'Bad.', params: null })])) })
      const editor = await openHome()
      const autosave = useBuilderAutosaveStore()
      changeOnce(editor)

      expect(await autosave.settle([HOME])).toBe(false)
      expect(autosave.stateOf(HOME)).toBe('invalid')
    })
  })

  describe('the assistant\'s mark on a save', () => {
    const marked = () => saves().map(call => 'assistant' in call.options.body)

    it('rides on the save of a Keep that changed the document, and on that one alone', async () => {
      const editor = await openHome()
      const autosave = useBuilderAutosaveStore()

      expect(await autosave.keepFromAssistant(HOME, () => {
        changeOnce(editor)
        return true
      })).toBe(true)
      changeOnce(editor, false)
      await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_DELAY_MS)

      expect(marked()).toEqual([true, false])
    })

    it('is not given to the person\'s next save by a Keep that changed nothing', async () => {
      const editor = await openHome()
      const autosave = useBuilderAutosaveStore()

      expect(await autosave.keepFromAssistant(HOME, () => false)).toBe(true)
      changeOnce(editor)
      await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_DELAY_MS)

      expect(marked()).toEqual([false])
    })

    it('is dropped when the save it rode on turns out to have nothing to send, and when the document is settled by taking theirs', async () => {
      const editor = await openHome()
      const autosave = useBuilderAutosaveStore()
      api.routes({ [LIST]: [row], [DETAIL]: envelope(3), [DRAFT]: failWith(503) })
      await autosave.keepFromAssistant(HOME, () => {
        changeOnce(editor)
        return true
      })
      expect(autosave.stateOf(HOME)).toBe('retrying')
      // The person undoes the Keep: the retry finds nothing to send.
      editor.undo()
      api.routes({ [LIST]: [row], [DETAIL]: envelope(3), [DRAFT]: (_url: string, options: { body: unknown }) => envelope(4, { draft: (options.body as { draft: unknown }).draft }) })
      await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_RETRY_MS[0]!)
      changeOnce(editor)
      await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_DELAY_MS)

      expect(marked().at(-1)).toBe(false)

      await autosave.keepFromAssistant(HOME, () => {
        changeOnce(editor, false)
        return true
      })
      autosave.settled(HOME)
      changeOnce(editor)
      await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_DELAY_MS)
      expect(marked().at(-1)).toBe(false)
    })
  })

  it('reports the most urgent state of all documents', async () => {
    const editor = await openHome()
    const autosave = useBuilderAutosaveStore()

    expect(autosave.overall).toBe('saved')
    changeOnce(editor)
    expect(autosave.overall).toBe('pending')
  })
})
