import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import { useBuilderAutosaveStore } from '~/stores/builderAutosave'
import { useBuilderEditorStore } from '~/stores/builderEditor'
import { moveNode, setNodeHidden, setNodeSetting } from '~/utils/builderWorkingCopy'
import { useBuilderHistoryStore } from '~/stores/builderHistory'
import { makeBuilderDocumentRow } from '~~/test/fixtures/builderDocument'
import { failWith } from '~~/test/helpers/api'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * The editor's documents and its undo history: a change is recorded and
 * saved, undo and redo walk the history across documents, and a role that
 * may only look changes nothing.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const HOME = 'template:home'
const HEADER = 'group:header'
const FOOTER = 'group:footer'
const MOBILE = 'group:mobile'
const url = (key: string) => `/api/builder/documents/${encodeURIComponent(key)}`

const envelope = (key: string, draft: unknown, i18n: unknown = {}): DocumentDetail => ({
  key,
  kind: key.split(':')[0] as BuilderDocumentKindEnum,
  draftRevision: 3,
  updatedAt: '2026-11-02T10:00:00+02:00',
  updatedBy: null,
  agent: null,
  publishedVersion: 1,
  hasUnpublishedChanges: false,
  draft,
  i18n,
  draftCatalogueHash: 'h',
})
const row = (key: string) => makeBuilderDocumentRow({ key })

const heroParts = (id: string) => ({
  blocks: {
    [`${id}-primaryButton`]: { type: 'button@1', settings: {} },
    [`${id}-secondaryButton`]: { type: 'button@1', settings: {} },
    [`${id}-image`]: { type: 'image@1', settings: {} },
  },
  blockOrder: [`${id}-primaryButton`, `${id}-secondaryButton`, `${id}-image`],
})

const HOME_DRAFT = {
  sections: { a: { type: 'hero_banner@5', settings: {}, ...heroParts('a') }, b: { type: 'products_grid@5', settings: { products: { mode: 'filter', ordering: 'newest', limit: 8 } }, blocks: { 'b-seeAllButton': { type: 'button@1', settings: {} } }, blockOrder: ['b-seeAllButton'] } },
  order: ['a', 'b'],
}
const HEADER_DRAFT = { sections: { menu: { type: 'header_menu@1', settings: {} } }, order: ['menu'] }

async function open(role: BuilderStaffRole = 'admin') {
  const store = useBuilderEditorStore()
  store.role = role
  await store.open(HOME)
  return store
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  api.routes({
    '/api/builder/documents': [row(HOME), row(HEADER)],
    [url(HOME)]: envelope(HOME, HOME_DRAFT),
    [url(HEADER)]: envelope(HEADER, HEADER_DRAFT),
    [`${url(HOME)}/draft`]: () => envelope(HOME, HOME_DRAFT),
    [`${url(HEADER)}/draft`]: () => envelope(HEADER, HEADER_DRAFT),
  })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('opening documents', () => {
  it('opens the page and the store\'s groups as working copies', async () => {
    const store = await open()

    expect(store.status).toBe('ready')
    expect(Object.keys(store.opened).sort()).toEqual([FOOTER, HEADER, MOBILE, HOME])
    expect(store.opened[HOME]!.copy).toEqual({ draft: HOME_DRAFT, i18n: {} })
  })

  it.each([
    ['a block type this build does not define', { sections: { a: { type: 'gone@1', settings: {} } }, order: ['a'] }, {}],
    ['an overlay that is not one', HOME_DRAFT, { en: 'x' }],
  ])('does not open a working copy with %s', async (_case, draft, i18n) => {
    api.routes({ '/api/builder/documents': [row(HOME)], [url(HOME)]: envelope(HOME, draft, i18n) })

    const store = await open()

    expect(store.status).toBe('unreadable')
    expect(store.opened[HOME]).toBeUndefined()
  })
})

describe('a page saved before it had a working part of its own', () => {
  const CONTACT = 'template:contact'
  const FORM = { type: 'contact_form@1', settings: {} }
  const TEXT = { type: 'rich_text@1', settings: { content: '<p>Γεια</p>' } }
  const OLD = { sections: { text: TEXT }, order: ['text'] }
  const WHOLE = { sections: { text: TEXT, contact_form: FORM }, order: ['text', 'contact_form'] }

  async function openContact(draft: unknown = OLD) {
    api.routes({
      '/api/builder/documents': [row(CONTACT)],
      [url(CONTACT)]: envelope(CONTACT, draft),
      [`${url(CONTACT)}/draft`]: () => ({ ...envelope(CONTACT, WHOLE), draftRevision: 4 }),
    })
    const store = useBuilderEditorStore()
    store.role = 'admin'
    await store.open(CONTACT)
    return store
  }
  const sent = () => api.callsTo(`${url(CONTACT)}/draft`).map(call => call.options.body)

  it('opens with it, and saves nothing of its own accord', async () => {
    const store = await openContact()
    await vi.runAllTimersAsync()

    expect(store.opened[CONTACT]!.copy.draft).toEqual(WHOLE)
    expect(store.canUndo).toBe(false)
    expect(sent()).toEqual([])
  })

  it('is saved whole before Django is asked to publish it, once', async () => {
    await openContact()
    const autosave = useBuilderAutosaveStore()

    expect(await autosave.settle([CONTACT])).toBe(true)
    expect(sent()).toEqual([{ draft: WHOLE, i18n: {} }])
    expect(await autosave.settle([CONTACT])).toBe(true)
    expect(sent()).toHaveLength(1)
  })

  it('is not saved for that when it holds the section already', async () => {
    await openContact(WHOLE)

    expect(await useBuilderAutosaveStore().settle([CONTACT])).toBe(true)
    expect(sent()).toEqual([])
  })

  it('keeps it through a change undone, and when someone else\'s copy is taken', async () => {
    const store = await openContact()

    store.move(CONTACT, 'contact_form', 0)
    expect(store.opened[CONTACT]!.copy.draft.order).toEqual(['contact_form', 'text'])
    store.undo()
    expect(store.opened[CONTACT]!.copy.draft.order).toEqual(['text', 'contact_form'])

    expect(store.takeTheirs(CONTACT, { ...envelope(CONTACT, { sections: {}, order: [] }), draftRevision: 9 })).toBe(true)
    expect(store.opened[CONTACT]!.copy.draft).toEqual({ sections: { contact_form: FORM }, order: ['contact_form'] })
  })
})

describe('a page with a working part nobody has saved', () => {
  const CONTACT = 'template:contact'
  const STANDARD = { sections: { contact_form: { type: 'contact_form@1', settings: {} } }, order: ['contact_form'] }
  const created = (_url: string, options: { body: { draft: unknown } }) => ({ ...envelope(CONTACT, options.body.draft), draftRevision: 1, publishedVersion: null, hasUnpublishedChanges: true })
  const puts = () => api.callsTo(`${url(CONTACT)}/draft`).map(({ options }) => [options.headers, options.body])

  beforeEach(() => {
    setTenant()
    api.routes({
      '/api/builder/documents': [row(HOME), row(HEADER)],
      [url(HEADER)]: envelope(HEADER, HEADER_DRAFT),
      [`${url(CONTACT)}/draft`]: created,
      [`${url(CONTACT)}/checkpoint`]: {},
      [`${url(CONTACT)}/versions`]: { count: 0, results: [] },
    })
  })

  async function openContact() {
    const store = useBuilderEditorStore()
    store.role = 'admin'
    await store.open(CONTACT)
    return store
  }

  it('is in the list with the stored ones, sorted, and not where the store does not serve it', async () => {
    const store = await openContact()
    expect(store.pages.map(({ key }) => key)).toEqual(['template:about', 'template:account', 'template:account-page', 'template:cart', 'template:checkout', 'template:checkout-success', CONTACT, 'template:content-page', 'template:feedback', HOME, 'template:message', 'template:not-found', 'template:product', 'template:products', 'template:products-category', 'template:search', 'template:sign-in', 'template:sign-up', 'template:vision', 'template:withdrawal'])

    setTenantFeatures({ feedback: false, cart: false })
    await store.open(CONTACT)
    expect(store.pages.map(({ key }) => key)).toEqual(['template:about', 'template:account', 'template:account-page', CONTACT, 'template:content-page', HOME, 'template:message', 'template:not-found', 'template:product', 'template:products', 'template:products-category', 'template:search', 'template:sign-in', 'template:sign-up', 'template:vision', 'template:withdrawal'])
  })

  it('opens as the store draws it, asking Django for no draft and no history, and writes nothing', async () => {
    const store = await openContact()
    const history = useBuilderHistoryStore()
    await history.load(CONTACT)
    await vi.runAllTimersAsync()

    expect(store.status).toBe('ready')
    expect(store.opened[CONTACT]!.copy).toEqual({ draft: STANDARD, i18n: {} })
    expect([history.status, history.versions]).toEqual(['ready', []])
    expect(api.callsTo(url(CONTACT))).toEqual([])
    expect(api.callsTo(`${url(CONTACT)}/versions`)).toEqual([])
    expect(puts()).toEqual([])
  })

  it('is created by its first change, against no revision, and saved against Django\'s from then on', async () => {
    const store = await openContact()
    const seo = (title: string) => ({ ...store.opened[CONTACT]!.copy, draft: { ...store.opened[CONTACT]!.copy.draft, settings: { seoTitle: title } } })

    store.change(CONTACT, seo('Μιλήστε μας'))
    await vi.runAllTimersAsync()
    store.change(CONTACT, seo('Ελάτε'))
    await vi.runAllTimersAsync()

    expect(puts()).toEqual([
      [{ 'If-Match': '0' }, { draft: { ...STANDARD, settings: { seoTitle: 'Μιλήστε μας' } }, i18n: {} }],
      [{ 'If-Match': '1' }, { draft: { ...STANDARD, settings: { seoTitle: 'Ελάτε' } }, i18n: {} }],
    ])
    expect(store.opened[CONTACT]!.meta.hasUnpublishedChanges).toBe(true)
  })

  it('is created before a version of it is named', async () => {
    await openContact()

    await useBuilderHistoryStore().save(CONTACT, 'Πρώτη')

    expect(puts()).toEqual([[{ 'If-Match': '0' }, { draft: STANDARD, i18n: {} }]])
    expect(api.callsTo(`${url(CONTACT)}/checkpoint`)).toHaveLength(1)
  })
})

describe('the store\'s own words in a header and footer nobody has saved', () => {
  const TEXTS: Record<string, unknown> = {
    el: { 'global': { 'shop': 'Μαγαζί {\'@\'} Πάτρα', 'footer.help': 'Ρωτήστε μας' }, 'components/Chrome/Navbar': { loyalty: 'Πόντοι' } },
    en: { global: { shop: 'Our shop' } },
  }
  const asked = () => api.callsTo('/api/texts/overrides').map(({ options }) => options.query.language)
  const answer = (texts: unknown, stored: string[] = []) => api.routes({
    '/api/builder/documents': [HOME, ...stored].map(row),
    [url(HOME)]: envelope(HOME, HOME_DRAFT),
    [url(HEADER)]: envelope(HEADER, HEADER_DRAFT),
    [url(FOOTER)]: envelope(FOOTER, { sections: { menu: { type: 'footer_menu@1', settings: {} } }, order: ['menu'] }),
    '/api/texts/overrides': texts,
  })

  it('are what the first save takes, in every language, as the pages draw them', async () => {
    answer((_url: string, { query }: { query: { language: string } }) => TEXTS[query.language])
    const { opened } = await open()

    const header = opened[HEADER]!.copy
    const labelOf = (id: string) => header.draft.sections.header_menu!.blocks![id]!.settings.label
    expect([labelOf('header_menu_1'), labelOf('header_menu_2'), labelOf('header_menu_5')]).toEqual(['Μαγαζί @ Πάτρα', 'Προσφορές', 'Πόντοι'])
    expect(header.i18n.en).toMatchObject({ header_menu_1: { '/label': 'Our shop' }, header_menu_5: { '/label': 'Rewards' } })
    const footer = opened[FOOTER]!.copy
    expect(footer.draft.sections.footer_menu!.blocks!.footer_menu_2!.settings.label).toBe('Ρωτήστε μας')
    expect(footer.i18n.en!.footer_menu_2).toEqual({ '/label': 'Help' })
    // Once for both groups.
    expect(asked()).toEqual(['el', 'en'])
  })

  it('open no editor when they cannot be read, for a save would replace them', async () => {
    answer(failWith(503))

    expect((await open()).status).toBe('error')
  })

  it('are not asked for by a store that saved both', async () => {
    answer(failWith(503), [HEADER, FOOTER])

    expect((await open()).status).toBe('ready')
    expect(asked()).toEqual([])
  })
})

describe('the footer nobody has saved', () => {
  it('is a group of the editor, opened as every page draws it, and asks Django for nothing', async () => {
    const store = await open()

    expect(store.groups.map(({ group }) => group)).toEqual(['header', 'mobile', 'footer'])
    // The phone's menu is empty until the store makes one: the phone lists the header's links, or its design's own.
    expect(store.opened[MOBILE]!.copy).toEqual({ draft: { sections: {}, order: [] }, i18n: {} })
    expect(store.opened[FOOTER]!.copy.draft.order).toEqual(['footer_menu'])
    expect(store.opened[FOOTER]!.copy.draft.sections.footer_menu!.blockOrder).toHaveLength(3)
    expect(store.opened[FOOTER]!.meta).toEqual({ draftRevision: 0, publishedVersion: null, hasUnpublishedChanges: false })
    expect(api.callsTo(url(FOOTER))).toEqual([])
  })

  it('is what a share link freezes only once someone changed it, and is created by that change', async () => {
    api.routes({
      '/api/builder/documents': [row(HOME), row(HEADER)],
      [url(HOME)]: envelope(HOME, HOME_DRAFT),
      [url(HEADER)]: envelope(HEADER, HEADER_DRAFT),
      [`${url(FOOTER)}/draft`]: (_url: string, options: { body: { draft: unknown } }) => ({ ...envelope(FOOTER, options.body.draft), draftRevision: 1 }),
    })
    const store = await open()
    expect(store.madeGroups.map(({ key }) => key)).toEqual([HEADER])

    const { copy } = store.opened[FOOTER]!
    const words = { type: 'free_section@1', settings: { heading: 'Δωρεάν αποστολή' } }
    store.change(FOOTER, { ...copy, draft: { sections: { ...copy.draft.sections, words }, order: ['words', ...copy.draft.order] } })
    expect(store.madeGroups.map(({ key }) => key)).toEqual([HEADER, FOOTER])
    await vi.runAllTimersAsync()

    expect(api.callsTo(`${url(FOOTER)}/draft`).map(({ options }) => [options.headers, options.body.draft.order])).toEqual([[{ 'If-Match': '0' }, ['words', 'footer_menu']]])
    expect(store.madeGroups.map(({ key }) => key)).toEqual([HEADER, FOOTER])
  })
})

describe('a template without a working part nobody has saved', () => {
  const MIDDLE = 'template:blog-post-middle'
  const EMPTY = { sections: {}, order: [] }
  const TEXT = { type: 'rich_text@1', settings: { content: '<p>Γεια</p>' } }
  const created = (key: string) => (_url: string, options: { body: { draft: unknown } }) =>
    ({ ...envelope(key, options.body.draft), draftRevision: 1, publishedVersion: null, hasUnpublishedChanges: true })
  const puts = (key: string) => api.callsTo(`${url(key)}/draft`).map(({ options }) => [options.headers, options.body])

  beforeEach(() => {
    setTenant()
    setTenantFeatures({ blog: true })
    api.routes({
      '/api/builder/documents': [row(HOME), row(HEADER)],
      [url(HEADER)]: envelope(HEADER, HEADER_DRAFT),
      [`${url(MIDDLE)}/draft`]: created(MIDDLE),
      [`${url(MIDDLE)}/checkpoint`]: {},
      [`${url(MIDDLE)}/versions`]: { count: 0, results: [] },
      [`${url('template:about')}/draft`]: created('template:about'),
      [`${url('template:vision')}/draft`]: created('template:vision'),
    })
  })

  async function openUnsaved(key: string) {
    const store = useBuilderEditorStore()
    store.role = 'admin'
    await store.open(key)
    return store
  }

  it('lists blog-post-middle while the blog is on, and drops it when the blog is off', async () => {
    const store = await openUnsaved(MIDDLE)
    expect(store.pages.map(({ key }) => key)).toContain(MIDDLE)

    setTenantFeatures({ blog: false })
    await store.open(MIDDLE)
    expect(store.status).toBe('notFound')
    expect(store.pages.map(({ key }) => key)).not.toContain(MIDDLE)
  })

  it.each(['template:blog-post-middle', 'template:about', 'template:vision'])('opens %s empty, asking Django for no draft and no history, and creates it with the first change', async (key) => {
    const store = await openUnsaved(key)
    const history = useBuilderHistoryStore()
    await history.load(key)
    await vi.runAllTimersAsync()

    expect(store.status).toBe('ready')
    expect(store.opened[key]!.copy).toEqual({ draft: EMPTY, i18n: {} })
    expect([history.status, history.versions]).toEqual(['ready', []])
    expect(api.callsTo(url(key))).toEqual([])
    expect(api.callsTo(`${url(key)}/versions`)).toEqual([])
    expect(puts(key)).toEqual([])

    const withText = { draft: { sections: { text: TEXT }, order: ['text'] }, i18n: {} }
    store.change(key, withText)
    await vi.runAllTimersAsync()

    expect(puts(key)).toEqual([[{ 'If-Match': '0' }, withText]])
    expect(store.opened[key]!.meta.draftRevision).toBe(1)
    expect(store.opened[key]!.meta.hasUnpublishedChanges).toBe(true)
  })

  it('is created before a version of it is named', async () => {
    await openUnsaved(MIDDLE)

    await useBuilderHistoryStore().save(MIDDLE, 'Πρώτη')

    expect(puts(MIDDLE)).toEqual([[{ 'If-Match': '0' }, { draft: EMPTY, i18n: {} }]])
    expect(api.callsTo(`${url(MIDDLE)}/checkpoint`)).toHaveLength(1)
  })
})

describe('moving a node', () => {
  it('moves it to the place named, as one change, and says where it went of how many', async () => {
    const store = await open()

    store.move(HOME, 'b', 0)

    expect(store.opened[HOME]!.copy.draft.order).toEqual(['b', 'a'])
    expect(store.moved).toEqual({ documentKey: HOME, nodeId: 'b', index: 0, count: 2 })
    expect(store.undo()).toBe(HOME)
    expect(store.opened[HOME]!.copy.draft.order).toEqual(['a', 'b'])
  })

  it('does nothing where it cannot go, nor for STAFF', async () => {
    const store = await open()
    store.move(HOME, 'b', 1)
    store.move(HOME, 'b', 2)
    expect(store.moved).toBeUndefined()
    expect(store.canUndo).toBe(false)

    store.role = 'staff'
    store.move(HOME, 'b', 0)
    expect(store.opened[HOME]!.copy.draft.order).toEqual(['a', 'b'])
    expect(store.moved).toBeUndefined()
  })
})

describe('the page of a message', () => {
  const MESSAGE = 'template:message'
  const node = (type: string) => ({ type, settings: {} })
  const draft = (order: string[]) => ({ sections: { news: node('message_result@1'), text: node('rich_text@1'), more: node('faq@3') }, order })

  async function openMessage(order: string[]) {
    api.routes({
      '/api/builder/documents': [row(MESSAGE), row(HEADER)],
      [url(HEADER)]: envelope(HEADER, HEADER_DRAFT),
      [url(MESSAGE)]: envelope(MESSAGE, draft(order)),
    })
    const store = useBuilderEditorStore()
    store.role = 'admin'
    await store.open(MESSAGE)
    return store
  }

  it('opens with the message first, wherever it was saved, as the page draws it', async () => {
    const store = await openMessage(['text', 'news', 'more'])

    expect(store.opened[MESSAGE]!.copy.draft.order).toEqual(['news', 'text', 'more'])
    expect(store.canUndo).toBe(false)
  })

  it('lets no section go above the message, and lets the others change places', async () => {
    const store = await openMessage(['news', 'text', 'more'])

    store.move(MESSAGE, 'text', 0)
    store.move(MESSAGE, 'news', 1)
    expect(store.opened[MESSAGE]!.copy.draft.order).toEqual(['news', 'text', 'more'])
    expect(store.moved).toBeUndefined()
    expect(store.canUndo).toBe(false)

    store.move(MESSAGE, 'more', 1)
    expect(store.opened[MESSAGE]!.copy.draft.order).toEqual(['news', 'more', 'text'])
  })
})

describe('changes and their history', () => {
  it('records a change, and undoes and redoes it in the document it was made in', async () => {
    const store = await open()
    const before = store.opened[HOME]!.copy
    const moved = moveNode(before, 'b', 0)

    store.change(HOME, moved)
    expect(store.opened[HOME]!.copy).toEqual(moved)
    expect(store.undo()).toBe(HOME)
    expect(store.opened[HOME]!.copy).toEqual(before)
    expect(store.redo()).toBe(HOME)
    expect(store.opened[HOME]!.copy).toEqual(moved)
  })

  it('walks back across documents, newest first', async () => {
    const store = await open()

    store.change(HOME, moveNode(store.opened[HOME]!.copy, 'b', 0))
    store.change(HEADER, setNodeHidden(store.opened[HEADER]!.copy, 'menu', true))

    expect(store.undo()).toBe(HEADER)
    expect(store.undo()).toBe(HOME)
    expect(store.canUndo).toBe(false)
  })

  it('makes typing into one setting one step, and a pause or another setting a new one', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(10_000)
    const store = await open()
    const before = store.opened[HOME]!.copy
    const type = (text: string, path = 'heading', at = 'a') =>
      store.change(HOME, setNodeSetting(store.opened[HOME]!.copy, at, path, text), { coalesce: `${at}/${path}` })

    type('Γ')
    now.mockReturnValue(10_000 + BUILDER_HISTORY_COALESCE_MS - 1)
    type('Γε')
    const word = store.opened[HOME]!.copy
    now.mockReturnValue(10_000 + 2 * BUILDER_HISTORY_COALESCE_MS)
    type('Γεια')
    type('Νέα', 'subheading')

    store.undo()
    store.undo()
    expect(store.opened[HOME]!.copy).toEqual(word)
    store.undo()
    expect(store.opened[HOME]!.copy).toEqual(before)
    expect(store.canUndo).toBe(false)
    now.mockRestore()
  })

  describe('a text typed over on the canvas', () => {
    const typeInto = (store: Awaited<ReturnType<typeof open>>, text: string, coalesce = 'canvas/1') =>
      store.change(HOME, setNodeSetting(store.opened[HOME]!.copy, 'a', 'heading', text), { coalesce, whole: true })

    it('is one step however long its pauses, and another text the next one', async () => {
      const now = vi.spyOn(Date, 'now').mockReturnValue(10_000)
      const store = await open()
      const before = store.opened[HOME]!.copy
      typeInto(store, 'Γ')
      now.mockReturnValue(10_000 + 60 * BUILDER_HISTORY_COALESCE_MS)
      typeInto(store, 'Γεια')
      const first = store.opened[HOME]!.copy
      typeInto(store, 'Γεια σου', 'canvas/2')

      store.undo()
      expect(store.opened[HOME]!.copy).toEqual(first)
      store.undo()
      expect(store.opened[HOME]!.copy).toEqual(before)
      expect(store.canUndo).toBe(false)
    })

    it('is taken back as if nothing was typed: the text, the history and what could be redone', async () => {
      const store = await open()
      const before = store.opened[HOME]!.copy
      typeInto(store, 'Πρώτη', 'canvas/1')
      store.undo()
      typeInto(store, 'Δεύτερη', 'canvas/2')
      expect(store.canRedo).toBe(false)

      store.forget('canvas/2')

      expect(store.opened[HOME]!.copy).toEqual(before)
      expect([store.canUndo, store.canRedo]).toEqual([false, true])
      store.redo()
      expect(findBuilderNode(store.opened[HOME]!.copy.draft, 'a')!.settings.heading).toBe('Πρώτη')
    })

    it(`gives back the oldest of ${BUILDER_HISTORY_LIMIT} steps too, which it had no room for`, async () => {
      const store = await open()
      const before = store.opened[HOME]!.copy
      for (let i = 0; i < BUILDER_HISTORY_LIMIT; i++) store.change(HOME, setNodeHidden(store.opened[HOME]!.copy, 'a', i % 2 === 0))
      typeInto(store, 'Γεια')

      store.forget('canvas/1')
      let steps = 0
      while (store.undo()) steps++
      expect(steps).toBe(BUILDER_HISTORY_LIMIT)
      expect(store.opened[HOME]!.copy).toEqual(before)
    })

    it('is a step like any other once it is kept: nothing is held to take it back with', async () => {
      const store = await open()
      typeInto(store, 'Γεια')
      const kept = store.opened[HOME]!.copy

      store.commit('canvas/1')
      store.forget('canvas/1')
      expect(store.opened[HOME]!.copy).toEqual(kept)
      expect(store.canUndo).toBe(true)
    })

    it('leaves a later change alone when it is not the last step', async () => {
      const store = await open()
      typeInto(store, 'Πρώτη', 'canvas/1')
      typeInto(store, 'Δεύτερη', 'canvas/2')
      const now = store.opened[HOME]!.copy

      store.forget('canvas/1')
      expect(store.opened[HOME]!.copy).toEqual(now)
    })
  })

  it('forgets what was undone once a new change is made', async () => {
    const store = await open()

    store.change(HOME, moveNode(store.opened[HOME]!.copy, 'b', 0))
    store.undo()
    store.change(HOME, setNodeHidden(store.opened[HOME]!.copy, 'a', true))

    expect(store.canRedo).toBe(false)
  })

  it(`keeps the last ${BUILDER_HISTORY_LIMIT} changes`, async () => {
    const store = await open()

    for (let i = 0; i < BUILDER_HISTORY_LIMIT + 5; i++) {
      store.change(HOME, setNodeHidden(store.opened[HOME]!.copy, 'a', i % 2 === 0))
    }
    let steps = 0
    while (store.undo()) steps++

    expect(steps).toBe(BUILDER_HISTORY_LIMIT)
  })

  it('records nothing for a change that changes nothing', async () => {
    const store = await open()

    store.change(HOME, structuredClone(store.opened[HOME]!.copy))

    expect(store.canUndo).toBe(false)
  })

  it('changes nothing for STAFF, who may only look', async () => {
    const store = await open('staff')
    const before = store.opened[HOME]!.copy

    store.change(HOME, moveNode(before, 'b', 0))

    expect(store.opened[HOME]!.copy).toBe(before)
    expect(store.canUndo).toBe(false)
  })

  it('takes someone else\'s saved copy, and drops the history of that document only', async () => {
    const store = await open()
    store.change(HOME, moveNode(store.opened[HOME]!.copy, 'b', 0))
    store.change(HEADER, setNodeHidden(store.opened[HEADER]!.copy, 'menu', true))
    const theirs = { ...envelope(HOME, { sections: { c: { type: 'hero_banner@5', settings: {}, ...heroParts('c') } }, order: ['c'] }), draftRevision: 9 }

    expect(store.takeTheirs(HOME, theirs)).toBe(true)

    expect(store.opened[HOME]!.copy.draft.order).toEqual(['c'])
    expect(store.opened[HOME]!.meta.draftRevision).toBe(9)
    expect(store.undo()).toBe(HEADER)
    expect(store.canUndo).toBe(false)
  })
})
