import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import { useBuilderAssistantStore } from '~/stores/builderAssistant'
import { useBuilderAutosaveStore } from '~/stores/builderAutosave'
import { useBuilderEditorStore } from '~/stores/builderEditor'
import { setNodeSetting } from '~/utils/builderWorkingCopy'
import { staticChildId } from '~~/shared/builder/staticParts'
import { failWith } from '~~/test/helpers/api'
import { makeBuilderDocumentRow } from '~~/test/fixtures/builderDocument'
import plan from '~~/test/fixtures/gateway/builderPlan.json'

/**
 * The editor's assistant: what it sends, how it reads the stream, and how a
 * result is kept, undone or turns out of date. The assistant proposes whole
 * copies; the person's Keep writes them through the editor's own `change`.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const HOME = 'template:home'
const DETAIL = `/api/builder/documents/${encodeURIComponent(HOME)}`
const DRAFT = `${DETAIL}/draft`
const RESETS_AT = '2026-12-01T00:00:00+02:00'

const draft = {
  sections: {
    hero: {
      type: 'hero_banner@5',
      settings: { heading: 'Μεγάλος τίτλος' },
      blocks: {
        'hero-primaryButton': { type: 'button@1', settings: {} },
        'hero-secondaryButton': { type: 'button@1', settings: {} },
        'hero-image': { type: 'image@1', settings: {} },
      },
      blockOrder: ['hero-primaryButton', 'hero-secondaryButton', 'hero-image'],
    },
    note: { type: 'rich_text@1', settings: { body: 'Σημείωση' } },
  },
  order: ['hero', 'note'],
}
const envelope = (revision: number, body?: unknown) => ({
  key: HOME,
  kind: 'template',
  draftRevision: revision,
  updatedAt: '2026-11-02T10:00:00+02:00',
  updatedBy: null,
  publishedVersion: 1,
  hasUnpublishedChanges: false,
  draft,
  i18n: {},
  draftCatalogueHash: 'h',
  ...(body as object | undefined),
})

/** What the gateway answers: the whole copy with the hero's heading rewritten, in two languages. */
const rewritten = (heading = 'Τίτλος', english = 'Title') => ({
  draft: { ...draft, sections: { ...draft.sections, hero: { ...draft.sections.hero, settings: { heading } } } },
  i18n: { en: { hero: { '/heading': english } } },
})

const sse = (events: Array<[string, unknown]>) =>
  events.map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join('')

const stream = (text: string, status = 200) => new Response(
  new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text))
      controller.close()
    },
  }),
  { status, headers: { 'Content-Type': 'text/event-stream' } },
)

const fetchMock = vi.fn<typeof fetch>()

const turn = (extra: Array<[string, unknown]> = [], body: { draft: unknown, i18n: unknown } = rewritten()) => stream(sse([
  ['delta', { text: 'Έκανα ' }],
  ['delta', { text: 'τον τίτλο.' }],
  ['tool', { name: 'update_section', status: 'running', nodeId: 'hero' }],
  ['tool', { name: 'update_section', status: 'done', nodeId: 'hero' }],
  ['proposal', body],
  ...extra,
  ['done', {}],
]))

async function open() {
  const editor = useBuilderEditorStore()
  editor.role = 'admin'
  await editor.open(HOME)
  const assistant = useBuilderAssistantStore()
  assistant.state = { available: true, settingsUrl: null, budget: { exhausted: false, resetsAt: RESETS_AT } }
  return { editor, assistant, autosave: useBuilderAutosaveStore() }
}

const requestBody = () => JSON.parse(String(fetchMock.mock.calls.at(-1)![1]!.body))
const hero = { documentKey: HOME, nodeId: 'hero' }

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  vi.setSystemTime(new Date('2026-11-02T12:00:00Z'))
  vi.stubGlobal('fetch', fetchMock)
  api.routes({
    '/api/builder/documents': [makeBuilderDocumentRow({ key: HOME })],
    [DETAIL]: envelope(3),
    [DRAFT]: (_url: string, options: { body: object }) => envelope(4, options.body),
  })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('asking the assistant', () => {
  it('sends the working copy as the editor holds it, the node, the mode and the conversation so far', async () => {
    const { editor, assistant } = await open()
    editor.change(HOME, setNodeSetting(editor.opened[HOME]!.copy, 'note', 'body', 'Αλλαγμένη σημείωση'))
    fetchMock.mockResolvedValueOnce(turn())
    await assistant.ask('Κάν\' το πιο σύντομο.', hero)
    fetchMock.mockResolvedValueOnce(turn())
    await assistant.ask('Και πιο ζεστό.', hero, 'ideas')

    expect(fetchMock.mock.calls[0]![0]).toBe('/api/builder/assistant')
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]!.body))).toMatchObject({
      documentKey: HOME,
      document: { draft: { sections: { note: { settings: { body: 'Αλλαγμένη σημείωση' } } } }, i18n: {} },
      nodeId: 'hero',
      mode: 'change',
      message: 'Κάν\' το πιο σύντομο.',
      history: [],
      locale: 'el',
    })
    expect(requestBody()).toMatchObject({
      mode: 'ideas',
      history: [
        { role: 'user', text: 'Κάν\' το πιο σύντομο.' },
        { role: 'assistant', text: 'Έκανα τον τίτλο.' },
      ],
    })
  })

  it('shows the words, closes the steps and lists what changed, field by field', async () => {
    const { assistant } = await open()
    fetchMock.mockResolvedValueOnce(turn())

    await assistant.ask('Πιο σύντομο', hero)

    expect(assistant.status).toBe('idle')
    expect(assistant.failure).toBeUndefined()
    expect(assistant.messages.map(message => [message.role, message.text])).toEqual([['user', 'Πιο σύντομο'], ['assistant', 'Έκανα τον τίτλο.']])
    expect(assistant.messages[1]!.tools).toEqual([{ name: 'update_section', status: 'done', nodeId: 'hero' }])
    expect(assistant.changes).toMatchObject([{ kind: 'setting', nodeId: 'hero', name: 'heading', before: 'Μεγάλος τίτλος', after: 'Τίτλος', translations: [{ locale: 'en', after: { '/heading': 'Title' } }] }])
  })

  it('ignores an event it does not know', async () => {
    const { assistant } = await open()
    fetchMock.mockResolvedValueOnce(turn([['trace', { anything: true }]]))

    await assistant.ask('Πιο σύντομο', hero)

    expect(assistant.failure).toBeUndefined()
    expect(assistant.changes).toHaveLength(1)
  })

  it('fails a stream that ended without done, and a payload that does not fit its event, and keeps none of their changes', async () => {
    const { assistant } = await open()
    fetchMock.mockResolvedValueOnce(stream(sse([['proposal', rewritten()]])))
    await assistant.ask('Πιο σύντομο', hero)

    expect(assistant.failure).toEqual({ code: 'turn_failed' })
    expect(assistant.changes).toEqual([])

    fetchMock.mockResolvedValueOnce(stream(sse([['proposal', { draft: 'no' }], ['done', {}]])))
    await assistant.ask('Πιο σύντομο', hero)

    expect(assistant.failure).toEqual({ code: 'turn_failed' })
    expect(assistant.changes).toEqual([])
  })

  it('takes an error event as the turn\'s failure and, for the budget, learns when it renews', async () => {
    const { assistant } = await open()
    fetchMock.mockResolvedValueOnce(stream(sse([['proposal', rewritten()], ['error', { message: 'Εξαντλήθηκε', code: 'budget_exhausted', resetsAt: RESETS_AT }]])))

    await assistant.ask('Πιο σύντομο', hero)

    expect(assistant.failure).toMatchObject({ code: 'budget_exhausted' })
    expect(assistant.state!.budget).toEqual({ exhausted: true, resetsAt: RESETS_AT })
    expect(assistant.changes).toEqual([])
  })

  it('reads a refusal before the stream by its code, and a 401 of the route as an ended session', async () => {
    const { assistant } = await open()
    const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
      new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })

    fetchMock.mockResolvedValueOnce(json(429, { code: 'rate_limited', error: 'x' }, { 'Retry-After': '90' }))
    await assistant.ask('Πιο σύντομο', hero)
    expect(assistant.failure).toEqual({ code: 'rate_limited', message: 'x', retryAfter: 90 })

    fetchMock.mockResolvedValueOnce(json(503, { code: 'unavailable', error: 'try later' }))
    await assistant.ask('Πιο σύντομο', hero)
    expect(assistant.failure).toEqual({ code: 'unavailable', message: 'try later', retryAfter: undefined })

    fetchMock.mockResolvedValueOnce(new Response('{"statusMessage":"Builder sign-in required"}', { status: 401 }))
    await assistant.ask('Πιο σύντομο', hero)
    expect(assistant.failure).toEqual({ code: 'session_expired', message: undefined, retryAfter: undefined })

    fetchMock.mockResolvedValueOnce(new Response('{"statusMessage":"The request is too large"}', { status: 413 }))
    await assistant.ask('Πιο σύντομο', hero)
    expect(assistant.failure).toEqual({ code: 'turn_too_large', message: undefined, retryAfter: undefined })

    fetchMock.mockResolvedValueOnce(json(404, { code: 'assistant_unavailable', error: 'x' }))
    await assistant.ask('Πιο σύντομο', hero)
    expect(assistant.state!.available).toBe(false)
  })

  it('asks nothing of a store without AI, an empty message, or a person who cannot edit', async () => {
    const { editor, assistant } = await open()

    await assistant.ask('   ', hero)
    editor.role = 'staff'
    await assistant.ask('Πιο σύντομο', hero)

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('ends the turn when stopped, with nothing to keep', async () => {
    const { assistant } = await open()
    fetchMock.mockImplementationOnce((_url, init) => new Promise((_resolve, reject) => {
      init!.signal!.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
    }))

    const asking = assistant.ask('Πιο σύντομο', hero)
    expect(assistant.status).toBe('working')
    expect(assistant.working).toMatchObject(hero)
    assistant.stop()
    await asking

    expect(assistant.status).toBe('idle')
    expect(assistant.failure).toBeUndefined()
    expect(assistant.changes).toEqual([])
  })
})

describe('keeping and undoing', () => {
  it('applies a kept change through the editor, so it can be undone, and saves it at once as the assistant\'s', async () => {
    const { editor, assistant } = await open()
    fetchMock.mockResolvedValueOnce(turn())
    await assistant.ask('Πιο σύντομο', hero)

    await assistant.keep()

    const copy = editor.opened[HOME]!.copy
    expect(copy.draft.sections.hero!.settings.heading).toBe('Τίτλος')
    expect(copy.i18n.en!.hero).toEqual({ '/heading': 'Title' })
    expect(api.callsTo(DRAFT)).toHaveLength(1)
    expect(api.callsTo(DRAFT)[0]!.options).toMatchObject({ method: 'PUT', headers: { 'If-Match': '3' }, body: { ...copy, assistant: true } })
    expect(assistant.changes).toEqual([])
    expect(editor.canUndo).toBe(true)
    editor.undo()
    expect(editor.opened[HOME]!.copy.draft.sections.hero!.settings.heading).toBe('Μεγάλος τίτλος')
  })

  it('saves what the person had pending first, so the checkpoint holds their work, and only the keep carries the mark', async () => {
    const { editor, assistant } = await open()
    fetchMock.mockResolvedValueOnce(turn())
    await assistant.ask('Πιο σύντομο', hero)
    editor.change(HOME, setNodeSetting(editor.opened[HOME]!.copy, 'note', 'body', 'Δική μου'))

    await assistant.keep()

    const saves = api.callsTo(DRAFT)
    expect(saves).toHaveLength(2)
    expect(saves[0]!.options.body).not.toHaveProperty('assistant')
    expect(saves[0]!.options.body.draft.sections.note.settings.body).toBe('Δική μου')
    expect(saves[1]!.options.body).toMatchObject({ assistant: true })
    expect(saves[1]!.options.body.draft.sections.hero.settings.heading).toBe('Τίτλος')
    expect(saves[1]!.options.body.draft.sections.note.settings.body).toBe('Δική μου')
  })

  it('keeps the mark on the save through its retries', async () => {
    const { assistant, autosave } = await open()
    fetchMock.mockResolvedValueOnce(turn())
    await assistant.ask('Πιο σύντομο', hero)
    const failing = vi.fn()
    api.routes({
      '/api/builder/documents': [makeBuilderDocumentRow({ key: HOME })],
      [DETAIL]: envelope(3),
      [DRAFT]: (_url: string, options: { body: object }) => {
        if (failing.mock.calls.length === 0) {
          failing()
          throw Object.assign(new Error('Bad Gateway'), { status: 502 })
        }
        return envelope(4, options.body)
      },
    })

    await assistant.keep()
    expect(autosave.stateOf(HOME)).toBe('retrying')
    await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_RETRY_MS[0]!)

    expect(api.callsTo(DRAFT).map(call => call.options.body.assistant)).toEqual([true, true])
    expect(autosave.stateOf(HOME)).toBe('saved')
  })

  it('keeps one change and leaves the rest to keep, without them turning out of date', async () => {
    const { editor, assistant } = await open()
    const body = rewritten()
    body.draft.sections.note = { type: 'rich_text@1', settings: { body: 'Νέα σημείωση' } }
    fetchMock.mockResolvedValueOnce(turn([], body))
    await assistant.ask('Πιο σύντομο', { documentKey: HOME, nodeId: null })
    expect(assistant.changes.map(change => change.id)).toEqual(['setting:hero:heading', 'setting:note:body'])

    await assistant.keep(['setting:note:body'])

    expect(editor.opened[HOME]!.copy.draft.sections.note!.settings.body).toBe('Νέα σημείωση')
    expect(editor.opened[HOME]!.copy.draft.sections.hero!.settings.heading).toBe('Μεγάλος τίτλος')
    expect(assistant.stale).toBe(false)
    expect(assistant.changes.map(change => change.id)).toEqual(['setting:hero:heading'])
  })

  it('undoes a change without applying it, and lets go of the result once none is left', async () => {
    const { editor, assistant } = await open()
    fetchMock.mockResolvedValueOnce(turn())
    await assistant.ask('Πιο σύντομο', hero)

    assistant.undo(['setting:hero:heading'])

    expect(assistant.changes).toEqual([])
    expect(assistant.preview).toBeUndefined()
    expect(editor.opened[HOME]!.copy.draft.sections.hero!.settings.heading).toBe('Μεγάλος τίτλος')
    expect(api.callsTo(DRAFT)).toHaveLength(0)
  })

  it('lets go of what goes into an added section when the section is undone, through its part too', async () => {
    const { assistant } = await open()
    const extras = 'extra-extras'
    const proposal = rewritten()
    const extra = {
      type: 'cta_banner@5',
      settings: { heading: 'Νέο' },
      blocks: { [extras]: { type: 'element_group@1', settings: {}, blocks: { x: { type: 'button@1', settings: { label: 'Αγορά' } } }, blockOrder: ['x'] } },
      blockOrder: [extras],
    }
    const body = { ...proposal, draft: { ...proposal.draft, sections: { ...proposal.draft.sections, extra }, order: [...proposal.draft.order, 'extra'] } }
    fetchMock.mockResolvedValueOnce(turn([], body))
    await assistant.ask('Πρόσθεσε', { documentKey: HOME, nodeId: null })
    expect(assistant.changes.map(change => change.id)).toContain('added:x')

    assistant.undo(['added:extra'])

    expect(assistant.changes.map(change => change.id)).toEqual(['setting:hero:heading'])
  })

  it('draws what keeping would make, over the editor\'s copy, which stays as it is', async () => {
    const { editor, assistant } = await open()
    fetchMock.mockResolvedValueOnce(turn())
    await assistant.ask('Πιο σύντομο', hero)

    expect(assistant.preview).toMatchObject({ documentKey: HOME, sections: ['hero'] })
    expect(assistant.preview!.copy.draft.sections.hero!.settings.heading).toBe('Τίτλος')
    expect(editor.opened[HOME]!.copy.draft.sections.hero!.settings.heading).toBe('Μεγάλος τίτλος')
  })
})

/** The page draws it first and the editor keeps it there, so what is proposed over it is shown, listed and kept below it. */
describe('a proposal over a working part that stays first', () => {
  const ACCOUNT = 'template:account'
  const page = { type: 'account_overview@1', settings: {} }
  const note = { type: 'rich_text@1', settings: { content: '<p>Σημείωση</p>' } }
  const news = { type: 'rich_text@1', settings: { content: '<p>Νέο</p>' } }
  const changed = { ...note, settings: { content: '<p>Άλλη</p>' } }
  const openAccount = async (proposed: object) => {
    const url = `/api/builder/documents/${encodeURIComponent(ACCOUNT)}`
    const stored = { key: ACCOUNT, draft: { sections: { page, note }, order: ['page', 'note'] } }
    api.routes({
      '/api/builder/documents': [makeBuilderDocumentRow({ key: ACCOUNT })],
      [url]: { ...envelope(3), ...stored },
      [`${url}/draft`]: (_url: string, options: { body: object }) => ({ ...envelope(4, options.body), key: ACCOUNT }),
    })
    const editor = useBuilderEditorStore()
    editor.role = 'admin'
    await editor.open(ACCOUNT)
    const assistant = useBuilderAssistantStore()
    assistant.state = { available: true, settingsUrl: null, budget: { exhausted: false, resetsAt: RESETS_AT } }
    fetchMock.mockResolvedValueOnce(turn([], { draft: proposed, i18n: {} }))
    await assistant.ask('Βάλε ένα νέο πάνω', { documentKey: ACCOUNT, nodeId: null })
    return { editor, assistant }
  }

  it.each([
    ['above it', { sections: { news, page, note: changed }, order: ['news', 'page', 'note'] }],
    ['without it', { sections: { news, note: changed }, order: ['news', 'note'] }],
  ])('keeps one of two changes and still offers the other: a section %s', async (_case, proposed) => {
    const { editor, assistant } = await openAccount(proposed)
    expect(assistant.changes.map(({ id }) => id)).toEqual(['added:news', 'setting:note:content'])
    expect(assistant.preview?.copy.draft.order).toEqual(['page', 'news', 'note'])

    await assistant.keep(['added:news'])
    expect(editor.opened[ACCOUNT]!.copy.draft.order).toEqual(['page', 'news', 'note'])
    expect([assistant.stale, assistant.changes.map(({ id }) => id)]).toEqual([false, ['setting:note:content']])

    await assistant.keep()
    expect(editor.opened[ACCOUNT]!.copy.draft.sections.note!.settings).toEqual(changed.settings)
  })

  it('offers no order that could do nothing', async () => {
    const { assistant } = await openAccount({ sections: { note, page }, order: ['note', 'page'] })
    expect([assistant.changes, assistant.preview]).toEqual([[], undefined])
  })
})

describe('what Keep may write', () => {
  it('offers nothing outside the node asked about, so a Keep cannot overwrite an edit made there meanwhile', async () => {
    const { editor, assistant } = await open()
    const body = rewritten()
    body.draft.sections.note = { type: 'rich_text@1', settings: { body: 'Του βοηθού' } }
    fetchMock.mockResolvedValueOnce(turn([], body))
    await assistant.ask('Πιο σύντομο', hero)

    expect(assistant.changes.map(change => change.id)).toEqual(['setting:hero:heading'])
    editor.change(HOME, setNodeSetting(editor.opened[HOME]!.copy, 'note', 'body', 'Δική μου'))
    await assistant.keep()

    expect(editor.opened[HOME]!.copy.draft.sections.note!.settings.body).toBe('Δική μου')
    expect(editor.opened[HOME]!.copy.draft.sections.hero!.settings.heading).toBe('Τίτλος')
  })

  it('keeps nothing while the person\'s own earlier edit is not saved, leaves its retry in place, and works once it is', async () => {
    const { editor, assistant, autosave } = await open()
    fetchMock.mockResolvedValueOnce(turn())
    await assistant.ask('Πιο σύντομο', hero)
    editor.change(HOME, setNodeSetting(editor.opened[HOME]!.copy, 'note', 'body', 'Δική μου'))
    const routes = (draftAnswer: unknown) => api.routes({
      '/api/builder/documents': [makeBuilderDocumentRow({ key: HOME })],
      [DETAIL]: envelope(3),
      [DRAFT]: draftAnswer,
    })
    routes(failWith(503))

    await assistant.keep()

    expect(editor.opened[HOME]!.copy.draft.sections.hero!.settings.heading).toBe('Μεγάλος τίτλος')
    expect(assistant.keepRefused).toBe(true)
    expect(assistant.changes).toHaveLength(1)
    expect(autosave.stateOf(HOME)).toBe('retrying')
    expect(api.callsTo(DRAFT).every(call => !('assistant' in call.options.body))).toBe(true)

    routes((_url: string, options: { body: object }) => envelope(4, options.body))
    await vi.advanceTimersByTimeAsync(BUILDER_AUTOSAVE_RETRY_MS[0]!)
    expect(autosave.stateOf(HOME)).toBe('saved')
    await assistant.keep()

    expect(assistant.keepRefused).toBe(false)
    expect(editor.opened[HOME]!.copy.draft.sections.hero!.settings.heading).toBe('Τίτλος')
    expect(api.callsTo(DRAFT).at(-1)!.options.body).toMatchObject({ assistant: true })
  })

  it('keeps the idea that was chosen when Keep was pressed, whatever is chosen while an earlier save is awaited', async () => {
    const { editor, assistant } = await open()
    const idea = (id: string) => ({
      title: id,
      summary: id,
      draft: {
        ...draft,
        sections: {
          ...draft.sections,
          hero: {
            ...draft.sections.hero,
            blocks: { ...draft.sections.hero.blocks, [id]: { type: 'stat@1', settings: { label: id } } },
            blockOrder: [...draft.sections.hero.blockOrder, id],
          },
        },
      },
      i18n: {},
    })
    fetchMock.mockResolvedValueOnce(stream(sse([['ideas', { options: [idea('first'), idea('second')] }], ['done', {}]])))
    await assistant.ask('2 ιδέες', hero, 'ideas')
    editor.change(HOME, setNodeSetting(editor.opened[HOME]!.copy, 'note', 'body', 'Δική μου'))

    const keeping = assistant.keep()
    assistant.choose(1)
    await keeping

    expect(assistant.chosen).toBe(0)
    expect(editor.opened[HOME]!.copy.draft.sections.hero!.blockOrder).toEqual(['hero-primaryButton', 'hero-secondaryButton', 'hero-image', 'first'])
    expect(editor.opened[HOME]!.copy.draft.sections.note!.settings.body).toBe('Δική μου')
  })
})

describe('a change that waits for an addition', () => {
  /** A FAQ as its block holds it now: its questions, and its static contact part, which every FAQ is made with (`staticChildId`). */
  const faq = (id: string, ...questions: string[]) => {
    const part = staticChildId(id, 'contactButton')
    return {
      type: 'faq@3',
      settings: { heading: 'Ε' },
      blocks: {
        ...Object.fromEntries(questions.map(question => [question, { type: 'faq_item@1', settings: { question } }])),
        [part]: { type: 'button@1', settings: {} },
      },
      blockOrder: [...questions, part],
    }
  }
  const listed = { ...draft, sections: { ...draft.sections, list: faq('list', 'q1', 'q2') }, order: [...draft.order, 'list'] }
  /** The proposal moves q1 out of the list into a new section. */
  const proposal = {
    draft: { ...listed, sections: { ...listed.sections, list: faq('list', 'q2'), extra: faq('extra', 'q1') }, order: [...listed.order, 'extra'] },
    i18n: {},
  }
  const scope = { documentKey: HOME, nodeId: null }

  async function askForTheMove() {
    api.routes({
      '/api/builder/documents': [makeBuilderDocumentRow({ key: HOME })],
      [DETAIL]: envelope(3, { draft: listed }),
      [DRAFT]: (_url: string, options: { body: object }) => envelope(4, options.body),
    })
    const opened = await open()
    fetchMock.mockResolvedValueOnce(turn([], proposal))
    await opened.assistant.ask('Μετακίνηση', scope)
    return opened
  }
  const holders = (editor: ReturnType<typeof useBuilderEditorStore>) => Object.entries(editor.opened[HOME]!.copy.draft.sections).filter(([, node]) => node.blockOrder?.includes('q1')).map(([id]) => id)

  it('keeps a move into a new section only with the section, and shows it until then', async () => {
    const { editor, assistant } = await askForTheMove()
    expect(assistant.changes.map(change => change.id)).toEqual(['added:extra', 'moved:q1'])

    await assistant.keep(['moved:q1'])

    // Nothing was applied, and nothing vanished.
    expect(holders(editor)).toEqual(['list'])
    expect(assistant.changes.map(change => change.id)).toEqual(['added:extra', 'moved:q1'])
    expect(api.callsTo(DRAFT)).toHaveLength(0)

    await assistant.keep(['added:extra'])
    expect(assistant.changes.map(change => change.id)).toEqual(['moved:q1'])
    expect(holders(editor)).toEqual(['list'])

    await assistant.keep(['moved:q1'])
    expect(holders(editor)).toEqual(['extra'])
    expect(assistant.changes).toEqual([])
  })

  it('keeps both with Keep all', async () => {
    const { editor, assistant } = await askForTheMove()

    await assistant.keep()

    expect(holders(editor)).toEqual(['extra'])
    expect(editor.opened[HOME]!.copy.draft.sections.list!.blockOrder).toEqual(['q2', staticChildId('list', 'contactButton')])
    expect(assistant.changes).toEqual([])
  })

  it('keeps a change that could not take effect on offer instead of dropping it', async () => {
    const { editor, assistant } = await open()
    const nested = (children: Record<string, unknown>, order: string[]) => ({ type: 'faq@1', settings: {}, blocks: children, blockOrder: order })
    const group = (id: string, children: Record<string, unknown> = {}) => ({ type: 'faq_item@1', settings: { question: id }, ...(Object.keys(children).length > 0 && { blocks: children, blockOrder: Object.keys(children) }) })
    // Two blocks that swap places in the tree: moving one into the other, which sits inside it, goes nowhere.
    const before = { ...draft, sections: { ...draft.sections, a: nested({ x: group('x', { y: group('y') }) }, ['x']) }, order: [...draft.order, 'a'] }
    const after = { ...draft, sections: { ...draft.sections, a: nested({ y: group('y', { x: group('x') }) }, ['y']) }, order: [...draft.order, 'a'] }
    editor.opened = { ...editor.opened, [HOME]: { ...editor.opened[HOME]!, copy: { draft: before, i18n: {} } as never } }
    fetchMock.mockResolvedValueOnce(turn([], { draft: after, i18n: {} }))
    await assistant.ask('Αντιμετάθεση', scope)
    expect(assistant.changes.map(change => change.id)).toEqual(['moved:y', 'moved:x'])

    await assistant.keep(['moved:x'])

    expect(assistant.changes.map(change => change.id)).toEqual(['moved:y', 'moved:x'])
  })
})

describe('a result that went out of date', () => {
  it('turns so when the node asked about changes, and offers nothing to keep or preview', async () => {
    const { editor, assistant } = await open()
    fetchMock.mockResolvedValueOnce(turn())
    await assistant.ask('Πιο σύντομο', hero)

    editor.change(HOME, setNodeSetting(editor.opened[HOME]!.copy, 'hero', 'heading', 'Δικός μου'))
    await assistant.keep()

    expect(assistant.stale).toBe(true)
    expect(assistant.preview).toBeUndefined()
    expect(assistant.changes).toHaveLength(1)
    expect(editor.opened[HOME]!.copy.draft.sections.hero!.settings.heading).toBe('Δικός μου')
    expect(api.callsTo(DRAFT).every(call => !('assistant' in call.options.body))).toBe(true)
  })

  it('does not when the person edits elsewhere on the page, and that edit is never undone by a keep', async () => {
    const { editor, assistant } = await open()
    fetchMock.mockResolvedValueOnce(turn())
    await assistant.ask('Πιο σύντομο', hero)

    editor.change(HOME, setNodeSetting(editor.opened[HOME]!.copy, 'note', 'body', 'Δική μου'))

    expect(assistant.stale).toBe(false)
    expect(assistant.changes.map(change => change.id)).toEqual(['setting:hero:heading'])
    await assistant.keep()
    expect(editor.opened[HOME]!.copy.draft.sections.note!.settings.body).toBe('Δική μου')
    expect(editor.opened[HOME]!.copy.draft.sections.hero!.settings.heading).toBe('Τίτλος')
  })

  it('asks again on the current copy, in place of the old turn', async () => {
    const { editor, assistant } = await open()
    fetchMock.mockResolvedValueOnce(turn())
    await assistant.ask('Πιο σύντομο', hero)
    editor.change(HOME, setNodeSetting(editor.opened[HOME]!.copy, 'hero', 'heading', 'Δικός μου'))
    fetchMock.mockResolvedValueOnce(turn([], rewritten('Νέος', 'New')))

    await assistant.retryOnCurrent()

    expect(requestBody()).toMatchObject({ message: 'Πιο σύντομο', history: [], document: { draft: { sections: { hero: { settings: { heading: 'Δικός μου' } } } } } })
    expect(assistant.messages.map(message => message.role)).toEqual(['user', 'assistant'])
    expect(assistant.stale).toBe(false)
  })
})

describe('ideas', () => {
  const options = [
    { title: 'Πρώτη', summary: 'Μία', ...rewritten('Πρώτος', 'First') },
    { title: 'Δεύτερη', summary: 'Δύο', ...rewritten('Δεύτερος', 'Second') },
  ]

  it('previews the one chosen and keeps it like a change', async () => {
    const { editor, assistant } = await open()
    fetchMock.mockResolvedValueOnce(stream(sse([['ideas', { options }], ['done', {}]])))
    await assistant.ask('3 ιδέες', hero, 'ideas')

    expect(assistant.preview!.copy.draft.sections.hero!.settings.heading).toBe('Πρώτος')
    assistant.choose(1)
    expect(assistant.preview!.copy.draft.sections.hero!.settings.heading).toBe('Δεύτερος')
    await assistant.keep()

    expect(editor.opened[HOME]!.copy.draft.sections.hero!.settings.heading).toBe('Δεύτερος')
    expect(editor.opened[HOME]!.copy.i18n.en!.hero).toEqual({ '/heading': 'Second' })
    expect(api.callsTo(DRAFT)[0]!.options.body.assistant).toBe(true)
    expect(assistant.ideas).toBeUndefined()
  })

  it('drops them on discard, leaving the page as it was', async () => {
    const { editor, assistant } = await open()
    fetchMock.mockResolvedValueOnce(stream(sse([['ideas', { options }], ['done', {}]])))
    await assistant.ask('3 ιδέες', hero, 'ideas')

    assistant.discard()

    expect(assistant.ideas).toBeUndefined()
    expect(assistant.preview).toBeUndefined()
    expect(editor.opened[HOME]!.copy.draft.sections.hero!.settings.heading).toBe('Μεγάλος τίτλος')
  })
})

describe('a page planned from a design', () => {
  const REFERENCE = { images: [{ mediaType: 'image/png' as const, data: 'iVBORw0KGgo=' }], html: '<h1>Γεια</h1>', textsAreMine: true }
  const plans = (data: unknown = plan) => stream(sse([
    ['tool', { name: 'propose_page_plan', status: 'running' }],
    ['tool', { name: 'propose_page_plan', status: 'done' }],
    ['plan', data],
    ['done', {}],
  ]))
  const refuses = (code: string) => stream(sse([['error', { message: 'x', code }]]))
  /** The page with the plan's section added, as a build answers it. */
  const built = () => turn([], { draft: { ...draft, sections: { ...draft.sections, faq: { type: 'faq@1', settings: {} } }, order: [...draft.order, 'faq'] }, i18n: {} })

  async function planned() {
    const opened = await open()
    fetchMock.mockResolvedValueOnce(plans())
    await opened.assistant.readDesign(HOME, REFERENCE, 'Διάβασε το')
    return opened
  }

  it('asks the plan\'s own route with the design and nothing of the page, and holds the plan for review with nothing changed', async () => {
    const { editor, assistant } = await planned()

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/builder/assistant/plan'])
    expect(requestBody()).toEqual({ documentKey: HOME, mode: 'plan', message: 'Διάβασε το', references: REFERENCE, locale: 'el' })
    expect(assistant.review).toMatchObject({ ...plan, documentKey: HOME })
    expect(assistant.design).toBeUndefined()
    expect(assistant.changes).toEqual([])
    expect(editor.opened[HOME]!.copy.draft).toEqual(draft)
    expect(api.callsTo(DRAFT)).toHaveLength(0)
  })

  it('builds the plan as the person left it, through a change they keep or undo, and sends it with later asks but never the pictures', async () => {
    const { assistant } = await planned()
    assistant.planSections(assistant.review!.sections.toReversed())
    fetchMock.mockResolvedValueOnce(built())

    await assistant.buildPlan('Φτιάξ\' τη')

    const left = { ...plan, sections: plan.sections.toReversed() }
    expect(fetchMock.mock.lastCall![0]).toBe('/api/builder/assistant')
    expect(requestBody()).toMatchObject({ documentKey: HOME, nodeId: null, mode: 'change', message: 'Φτιάξ\' τη' })
    expect(requestBody().plan).toEqual(left)
    expect(assistant.review).toBeUndefined()
    expect(assistant.changes).toMatchObject([{ kind: 'added', nodeId: 'faq' }])
    expect(api.callsTo(DRAFT)).toHaveLength(0)
    await assistant.keep()
    expect(api.callsTo(DRAFT)).toHaveLength(1)

    fetchMock.mockResolvedValueOnce(turn())
    await assistant.ask('Πιο σύντομο', hero)
    expect(requestBody().plan).toEqual(left)
    expect(JSON.stringify(requestBody())).not.toContain(REFERENCE.images[0]!.data)
    fetchMock.mockResolvedValueOnce(turn())
    await assistant.ask('Ιδέες', hero, 'ideas')
    expect(requestBody()).not.toHaveProperty('plan')
  })

  it.each([
    ['failed', () => fetchMock.mockResolvedValueOnce(refuses('turn_timeout')), 'turn_timeout'],
    ['answered in words alone', () => fetchMock.mockResolvedValueOnce(stream(sse([['delta', { text: 'Δεν μπορώ.' }], ['done', {}]]))), undefined],
  ])('gives the plan back to review when its build %s', async (_how, answers, code) => {
    const { assistant } = await planned()
    const reviewed = assistant.review
    answers()

    await assistant.buildPlan('Φτιάξ\' τη')

    expect(assistant.failure?.code).toBe(code)
    expect(assistant.review).toEqual(reviewed)
  })

  it('asks nothing of a cancelled plan again, after a build that failed', async () => {
    const { assistant } = await planned()
    const said = assistant.messages
    for (const _ of [1, 2]) {
      fetchMock.mockResolvedValueOnce(refuses('provider_error'))
      await assistant.buildPlan('Φτιάξ\' τη')
    }
    expect(assistant.messages).toHaveLength(4)

    assistant.cancelPlan()

    expect(assistant.failure).toBeUndefined()
    expect(assistant.messages).toEqual(said)
    const asked = fetchMock.mock.calls.length
    await assistant.retryOnCurrent()
    expect(fetchMock).toHaveBeenCalledTimes(asked)
    fetchMock.mockResolvedValueOnce(turn())
    await assistant.ask('Πιο σύντομο', hero)
    expect(requestBody()).not.toHaveProperty('plan')
    expect(JSON.stringify(requestBody().history)).not.toContain('Φτιάξ')
  })

  it('takes a built plan out of the asks of a new conversation', async () => {
    const { assistant } = await planned()
    fetchMock.mockResolvedValueOnce(built())
    await assistant.buildPlan('Φτιάξ\' τη')

    assistant.reset()
    fetchMock.mockResolvedValueOnce(turn())
    await assistant.ask('Πιο σύντομο', hero)

    expect(requestBody()).not.toHaveProperty('plan')
  })

  it('names the page a new conversation would take work from: a turn, a plan or changes not kept', async () => {
    const { assistant } = await open()
    expect(assistant.unfinished).toBeUndefined()
    const answer = Promise.withResolvers<Response>()
    fetchMock.mockReturnValueOnce(answer.promise)
    const reading = assistant.readDesign('page:new', REFERENCE, 'Διάβασε το')
    expect(assistant.unfinished).toBe('page:new')
    answer.resolve(plans())
    await reading
    expect(assistant.unfinished).toBe('page:new')
    assistant.cancelPlan()
    expect(assistant.unfinished).toBeUndefined()

    fetchMock.mockResolvedValueOnce(turn())
    await assistant.ask('Πιο σύντομο', hero)
    expect(assistant.unfinished).toBe(HOME)
    assistant.undo()
    expect(assistant.unfinished).toBeUndefined()
  })

  it('leaves the reading that follows alone when the one before it ends late', async () => {
    const { assistant } = await open()
    const late = Promise.withResolvers<Response>()
    fetchMock.mockReturnValueOnce(late.promise)
    const first = assistant.readDesign(HOME, REFERENCE, 'Διάβασε το')
    assistant.reset()
    fetchMock.mockImplementationOnce(() => new Promise(() => undefined))
    void assistant.readDesign('page:new', REFERENCE, 'Διάβασε το')

    late.resolve(plans())
    await first

    expect(assistant.review).toBeUndefined()
    expect(assistant.working).toEqual({ documentKey: 'page:new', nodeId: null })
    expect(assistant.design?.documentKey).toBe('page:new')
  })

  it('says nothing of a refusal whose conversation was let go while it was read', async () => {
    const { assistant } = await open()
    let body: ReadableStreamDefaultController<Uint8Array> | undefined
    fetchMock.mockResolvedValueOnce(new Response(new ReadableStream({
      start(controller) {
        body = controller
      },
    }), { status: 503 }))
    const first = assistant.readDesign(HOME, REFERENCE, 'Διάβασε το')
    await vi.waitFor(() => expect(body).toBeDefined())
    await Promise.resolve()
    assistant.reset()

    body!.enqueue(new TextEncoder().encode('{"code":"unavailable","error":"x"}'))
    body!.close()
    await first

    expect(assistant.failure).toBeUndefined()
  })

  it('builds nothing of a plan with no section left, and takes no ask while a plan waits', async () => {
    const { assistant } = await planned()

    await assistant.ask('Πιο σύντομο', hero)
    assistant.planSections([])
    await assistant.buildPlan('Φτιάξ\' τη')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(assistant.messages).toHaveLength(2)
  })

  it('keeps the design of a reading that failed and reads it again for the same page, in place of the first try', async () => {
    const { assistant } = await open()
    fetchMock.mockResolvedValueOnce(refuses('provider_error'))
    await assistant.readDesign('page:new', REFERENCE, 'Διάβασε το')
    expect(assistant.failure).toMatchObject({ code: 'provider_error' })
    expect(assistant.review).toBeUndefined()
    const first = requestBody()

    fetchMock.mockResolvedValueOnce(plans())
    await assistant.retryOnCurrent()

    expect(requestBody()).toEqual(first)
    expect(assistant.messages.map(({ role }) => role)).toEqual(['user', 'assistant'])
    expect(assistant.failure).toBeUndefined()
    expect(assistant.review?.documentKey).toBe('page:new')
    expect(api.callsTo('/api/builder/documents/*').filter(call => call.options?.method === 'PUT')).toHaveLength(0)
  })

  it.each([
    ['holds a section this editor cannot name', { ...plan, sections: [{ ...plan.sections[0]!, type: 'carousel_of_doom' }] }, 'plan_invalid'],
    ['is not a plan', { sections: 'x' }, 'turn_failed'],
  ])('refuses a plan that %s', async (_what, data, code) => {
    const { assistant } = await open()
    fetchMock.mockResolvedValueOnce(plans(data))

    await assistant.readDesign(HOME, REFERENCE, 'Διάβασε το')

    expect(assistant.review).toBeUndefined()
    expect(assistant.failure).toEqual({ code })
  })

  it('takes a reading that ended with no plan as failed', async () => {
    const { assistant } = await open()
    fetchMock.mockResolvedValueOnce(stream(sse([['done', {}]])))

    await assistant.readDesign(HOME, REFERENCE, 'Διάβασε το')

    expect(assistant.failure).toEqual({ code: 'turn_failed' })
  })

  it.each([['stopped', 'stop'], ['left', 'reset']] as const)('ends the stream when %s, and lets the design go', async (_how, end) => {
    const { assistant } = await open()
    let signal: AbortSignal | undefined
    fetchMock.mockImplementationOnce((_url, init) => new Promise((_resolve, reject) => {
      signal = init!.signal!
      signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
    }))

    const reading = assistant.readDesign(HOME, REFERENCE, 'Διάβασε το')
    expect(assistant.working).toEqual({ documentKey: HOME, nodeId: null })
    assistant[end]()
    await reading

    expect(signal!.aborted).toBe(true)
    expect(assistant.status).toBe('idle')
    expect(assistant.failure).toBeUndefined()
    expect(assistant.design).toBeUndefined()
    expect(assistant.review).toBeUndefined()
  })

  it('builds nothing once the budget is used up, and keeps the plan as the person left it for when it is back', async () => {
    const { assistant } = await planned()
    assistant.planSections(assistant.review!.sections.toReversed())
    const reviewed = assistant.review
    fetchMock.mockResolvedValueOnce(stream(sse([['error', { message: 'x', code: 'budget_exhausted', resetsAt: RESETS_AT }]])))
    await assistant.buildPlan('Φτιάξ\' τη')
    const sent = fetchMock.mock.calls.length
    expect(assistant.canAsk).toBe(false)

    await assistant.buildPlan('Φτιάξ\' τη')

    expect(fetchMock).toHaveBeenCalledTimes(sent)
    expect(assistant.review).toEqual(reviewed)

    assistant.state = { ...assistant.state!, budget: { exhausted: false, resetsAt: RESETS_AT } }
    fetchMock.mockResolvedValueOnce(built())
    await assistant.buildPlan('Φτιάξ\' τη')
    expect(fetchMock).toHaveBeenCalledTimes(sent + 1)
  })

  it('sends no ask, new or again, once the budget is used up, and loses none of the conversation', async () => {
    const { assistant } = await open()
    fetchMock.mockResolvedValueOnce(refuses('provider_error'))
    await assistant.ask('Πιο σύντομο', hero)
    const said = assistant.messages
    assistant.state = { ...assistant.state!, budget: { exhausted: true, resetsAt: RESETS_AT } }

    await assistant.ask('Πιο ζεστό', hero)
    await assistant.retryOnCurrent()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(assistant.messages).toEqual(said)
  })

  it('reads no design for a store without AI or whose month\'s budget is used up', async () => {
    const { assistant } = await open()
    expect(assistant.readsDesigns).toBe(true)

    assistant.state = { ...assistant.state!, budget: { exhausted: true, resetsAt: RESETS_AT } }
    expect(assistant.readsDesigns).toBe(false)
    await assistant.readDesign(HOME, REFERENCE, 'Διάβασε το')
    expect(assistant.failure).toEqual({ code: 'budget_exhausted' })
    assistant.state = { ...assistant.state!, available: false, budget: { exhausted: false, resetsAt: RESETS_AT } }
    expect(assistant.readsDesigns).toBe(false)
    await assistant.readDesign(HOME, REFERENCE, 'Διάβασε το')

    expect(fetchMock).not.toHaveBeenCalled()
    // Kept, with why, for when the store can read it.
    expect(assistant.failure).toEqual({ code: 'assistant_unavailable' })
    expect(assistant.design).toMatchObject({ documentKey: HOME, reference: REFERENCE })
  })
})
