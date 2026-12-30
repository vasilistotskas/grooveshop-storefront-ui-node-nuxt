/**
 * What the editor reads of Django's envelope: the revision its next save is
 * made against, where the document's publishing stands, and who saved it last
 * and when, which a page nobody has saved has not.
 */
export type BuilderEditorDocumentMeta
  = Pick<DocumentDetail, 'draftRevision' | 'publishedVersion' | 'hasUnpublishedChanges'>
    & Partial<Pick<DocumentDetail, 'updatedAt' | 'updatedBy' | 'agent'>>

/** A document the editor can open, as its list names it. */
export type BuilderEditorListed = Pick<DocumentList, 'key' | 'kind'>

/**
 * A document the editor holds: Django's envelope of the last save, the
 * working copy being edited, and the copy that save holds (so the editor
 * knows whether anything is left to save).
 */
export interface BuilderEditorDocument {
  meta: BuilderEditorDocumentMeta
  copy: BuilderWorkingCopy
  saved: BuilderWorkingCopy
  /**
   * `copy` was completed as it was opened, so Django does not hold it: its
   * draft lacks the page's anchor (`withBuilderAnchor`) or has it out of its
   * place (`withLeadingAnchor`), or there is none, for a template nobody has
   * saved (`builderStandardPage`, `builderStandardGroup`, or empty where it has no anchor). Nobody
   * changed anything, so nothing is offered to publish for it; but Django
   * would refuse what it holds, so `copy` is saved before Django is asked to
   * judge it (`settle`).
   */
  completed?: true
}

/**
 * Where the editor's documents stand:
 * - `notFound`: the store has no document of the key asked for;
 * - `unreadable`: a working copy is not one this build can open and save
 *   back whole (`ZodBuilderDraft`, `upgradeDraft`), so it is not opened;
 * - `error`: Django could not be asked.
 */
export type BuilderEditorStatus = 'idle' | 'loading' | 'ready' | 'notFound' | 'unreadable' | 'error'

/** A node moved among its siblings: to place `index` (0 is the first) of `count`. */
export interface BuilderEditorMove {
  documentKey: string
  nodeId: string
  index: number
  count: number
}

/** One step of the editor's undo history: a document before and after a change. */
interface BuilderHistoryEntry {
  key: string
  before: BuilderWorkingCopy
  after: BuilderWorkingCopy
  /** What the change edited (one setting of one node), so typing into it is one step. */
  coalesce?: string
  /** When the change was last extended, in milliseconds. */
  at: number
}

/**
 * The page editor's documents: the list of everything the store has, and
 * the working copies it has opened, which are the page being edited and the
 * section groups drawn around every page (`BUILDER_EDITOR_GROUPS`). Every
 * change goes through `change`, which records it for undo and hands the
 * document to the autosave (`useBuilderAutosaveStore`). Undo and redo span
 * every open document and survive saves.
 *
 * Browser only: the editor renders inside `<ClientOnly>`, so nothing here
 * travels in a server payload.
 */
export const useBuilderEditorStore = defineStore('builderEditor', () => {
  /** The signed-in staff member's id, used to tell their own AI apps from other staff members'. */
  const staffId = ref<number>()
  /** The signed-in staff member's role, which decides whether the editor changes anything. */
  const role = ref<BuilderStaffRole>()
  /**
   * Whether this staff member may edit, publish and schedule. STAFF open the
   * editor read-only: everything is browsable, nothing is offered that
   * writes (Django refuses those writes either way).
   */
  const canEdit = computed(() => role.value !== undefined && BUILDER_EDITING_ROLES.includes(role.value))

  const documents = ref<BuilderEditorListed[]>([])
  const tenant = useTenantStore()
  const { $i18n } = useNuxtApp()
  const opened = shallowRef<Readonly<Record<string, BuilderEditorDocument>>>({})
  const status = ref<BuilderEditorStatus>('idle')

  const undoStack = shallowRef<readonly BuilderHistoryEntry[]>([])
  const redoStack = shallowRef<readonly BuilderHistoryEntry[]>([])
  /**
   * The history as it was before the text being typed over, while that can
   * still be taken back as never made (`forget`): its first change drops what
   * could be redone, and the oldest step of a full history. One at a time, and
   * let go once it is kept (`commit`).
   */
  let beforeEdit: { coalesce: string, undo: readonly BuilderHistoryEntry[], redo: readonly BuilderHistoryEntry[] } | undefined
  const canUndo = computed(() => canEdit.value && undoStack.value.length > 0)
  const canRedo = computed(() => canEdit.value && redoStack.value.length > 0)

  /** What the page switcher offers: the templates of the storefront's pages and the pages the store made. */
  const pages = computed(() => documents.value.filter(({ kind }) => kind === 'template' || kind === 'page'))

  /** The section groups of every page, in the order the storefront draws them, saved or not (`builderUnsavedGroups`). */
  const groups = computed(() => BUILDER_EDITOR_GROUPS.flatMap((group) => {
    const key = builderDocumentKey('group', group)
    return documents.value.some(document => document.key === key) ? [{ group, key }] : []
  }))

  /**
   * Of those, the ones that are more than the standard of a group nobody has
   * saved: what a share link freezes. An untouched header is drawn from the
   * design's own standard, and freezing it would save a draft nobody made.
   */
  const madeGroups = computed(() => groups.value.filter(({ key }) => {
    const document = opened.value[key]
    return document === undefined || document.meta.draftRevision !== BUILDER_NEW_DOCUMENT_REVISION || !sameWorkingCopy(document.copy, document.saved)
  }))

  /** Django's list with the pages and the groups nobody has saved (`builderUnsavedPages`, `builderUnsavedGroups`), sorted by key as Django sorts its own. */
  function listed(stored: readonly DocumentList[]): BuilderEditorListed[] {
    const keys = stored.map(({ key }) => key)
    const unsaved = [
      ...builderUnsavedPages(keys, tenant.config).map(key => ({ key, kind: 'template' as const })),
      ...builderUnsavedGroups(keys).map(key => ({ key, kind: 'group' as const })),
    ]
    return [...stored, ...unsaved].sort((a, b) => a.key < b.key ? -1 : 1)
  }

  /** A template or a section group nobody has saved, opened as the store draws it (or empty where it has no working part of its own): Django creates it with the first save, made against no revision. */
  async function unsavedDocument(key: string, storeWords: () => Promise<StandardGroupWords>): Promise<BuilderEditorDocument | undefined> {
    const { kind, name } = parseBuilderDocumentKey(key)
    const known = kind === 'group'
      ? name !== undefined && isBuilderEditorGroup(name)
      : kind === 'template' && name !== undefined && isStaticLayoutPageType(name)
    if (!known) return undefined
    const copy = (kind === 'group' && isAnchoredGroup(name)
      ? builderStandardGroup(name, builderEditorBlocks, tenant.schemaName, await storeWords())
      : builderStandardPage(key, builderEditorBlocks, tenant.schemaName)) ?? { draft: { sections: {}, order: [] }, i18n: {} }
    const meta = { draftRevision: BUILDER_NEW_DOCUMENT_REVISION, publishedVersion: null, hasUnpublishedChanges: false }
    return { meta, copy, saved: copy, completed: true }
  }

  /** The words of the standard header and footer as the store's pages have them, its own texts among them in every language. */
  async function readStoreWords(): Promise<StandardGroupWords> {
    const texts = await Promise.all(STANDARD_GROUP_LOCALES.map(async language =>
      [language, await $api('/api/texts/overrides', { query: { language } })] as const))
    return standardGroupWords(Object.fromEntries(texts), text => $i18n.rt(text))
  }

  /** A document as Django answered it, opened: its working copy, with its page's anchor. `undefined` for one this build cannot open. */
  function documentOf(meta: DocumentDetail): BuilderEditorDocument | undefined {
    const stored = readBuilderWorkingCopy(meta.key, meta.draft, meta.i18n)
    if (!stored) return undefined
    const copy = withLeadingAnchor(meta.key, withBuilderAnchor(meta.key, stored, builderEditorBlocks))
    return { meta, copy, saved: copy, ...(copy !== stored && { completed: true as const }) }
  }

  async function read(key: string): Promise<BuilderEditorDocument | undefined> {
    return documentOf(await $api(`/api/builder/documents/${encodeURIComponent(key)}`))
  }

  function put(key: string, document: BuilderEditorDocument): void {
    opened.value = { ...opened.value, [key]: document }
  }

  /** The store's theme document, once opened: every page draws with it. */
  const theme = computed(() => opened.value[BUILDER_THEME_DOCUMENT])

  /**
   * The documents the editor works on with the page `key`: the page, the
   * section groups as the outline lists them, then the theme. What `open`
   * opens, what the Publish dialog offers and what presence reports.
   */
  function documentsWith(key: string): string[] {
    const themeKeys = documents.value.some(document => document.key === BUILDER_THEME_DOCUMENT) ? [BUILDER_THEME_DOCUMENT] : []
    return [key, ...groups.value.map(group => group.key), ...themeKeys]
  }

  /**
   * Opens the document `key` and those it is worked on with
   * (`documentsWith`). The list is read again each time, so a page another
   * editor made appears; a working copy already open is kept as it is.
   */
  async function open(key: string): Promise<void> {
    status.value = 'loading'
    try {
      const stored = await $api('/api/builder/documents')
      documents.value = listed(stored)
      if (!documents.value.some(document => document.key === key)) {
        status.value = 'notFound'
        return
      }
      const wanted = documentsWith(key).filter(wantedKey => !opened.value[wantedKey])
      // Read once for the header and the footer, and by no store that saved both.
      let words: Promise<StandardGroupWords> | undefined
      const storeWords = () => words ??= readStoreWords()
      const fetched = await Promise.all(wanted.map(async wantedKey =>
        [wantedKey, stored.some(document => document.key === wantedKey) ? await read(wantedKey) : await unsavedDocument(wantedKey, storeWords)] as const))
      const readable = fetched.filter((entry): entry is readonly [string, BuilderEditorDocument] => entry[1] !== undefined)
      if (readable.length < fetched.length) {
        status.value = 'unreadable'
        return
      }
      opened.value = { ...opened.value, ...Object.fromEntries(readable) }
      status.value = 'ready'
    }
    catch (error) {
      log.error({ action: 'builder:open', document: key, error })
      status.value = 'error'
    }
  }

  /** Django's envelope of each named document as it stands now, applied to nothing. */
  async function peek(keys: readonly string[]): Promise<Record<string, DocumentDetail>> {
    return Object.fromEntries(await Promise.all(keys.map(async key =>
      [key, await $api(`/api/builder/documents/${encodeURIComponent(key)}`)] as const)))
  }

  /**
   * Reads again what is published, after a publish: the list and each named
   * document's publish state (`publishedVersion`, `hasUnpublishedChanges`).
   * Nothing else of the envelope is taken: its `draftRevision` stays the
   * revision of the copy this editor holds, so a draft someone saved in the
   * meantime is never vouched for by the next save's `If-Match` or the next
   * publish's `revisions`: it meets them as a conflict.
   */
  async function refresh(keys: readonly string[]): Promise<void> {
    const [list, metas] = await Promise.all([$api('/api/builder/documents'), peek(keys)])
    documents.value = listed(list)
    for (const [key, meta] of Object.entries(metas)) {
      const document = opened.value[key]
      if (document) {
        put(key, { ...document, meta: { ...document.meta, publishedVersion: meta.publishedVersion, hasUnpublishedChanges: meta.hasUnpublishedChanges } })
      }
    }
  }

  function setCopy(key: string, copy: BuilderWorkingCopy): void {
    const document = opened.value[key]
    if (!document) return
    put(key, { ...document, copy })
    useBuilderAutosaveStore().schedule(key)
  }

  /**
   * Changes a document: recorded for undo (forgetting what was undone), then
   * saved. Changes with the same `coalesce` (one setting of one node) made
   * within `BUILDER_HISTORY_COALESCE_MS` of each other are one step, so undo
   * takes back a word typed, not a letter. With `whole`, all of them are one
   * step however long apart: a text typed over on the canvas is one, from its
   * first key to its last.
   */
  function change(key: string, made: BuilderWorkingCopy, { coalesce, whole = false }: { coalesce?: string, whole?: boolean } = {}): void {
    const document = opened.value[key]
    const next = withLeadingAnchor(key, made)
    if (!canEdit.value || !document || sameWorkingCopy(document.copy, next)) return
    const now = Date.now()
    const last = undoStack.value.at(-1)
    const extendsLast = coalesce !== undefined && last?.key === key && last.coalesce === coalesce
      && redoStack.value.length === 0 && (whole || now - last.at < BUILDER_HISTORY_COALESCE_MS)
    if (whole && coalesce !== undefined && !extendsLast) beforeEdit = { coalesce, undo: undoStack.value, redo: redoStack.value }
    undoStack.value = extendsLast
      ? [...undoStack.value.slice(0, -1), { ...last!, after: next, at: now }]
      : [...undoStack.value, { key, before: document.copy, after: next, at: now, ...(coalesce !== undefined && { coalesce }) }].slice(-BUILDER_HISTORY_LIMIT)
    redoStack.value = []
    setCopy(key, next)
  }

  /**
   * Takes back the step of `coalesce` as if it was never made, while it is the
   * last one and not kept yet: the document and the history are as they were,
   * what could be redone and the oldest step included.
   */
  function forget(coalesce: string): void {
    const entry = undoStack.value.at(-1)
    if (entry?.coalesce !== coalesce || beforeEdit?.coalesce !== coalesce) return
    undoStack.value = beforeEdit.undo
    redoStack.value = beforeEdit.redo
    beforeEdit = undefined
    setCopy(entry.key, entry.before)
  }

  /** Keeps the step of `coalesce`: it is a step like any other from now on. */
  function commit(coalesce: string): void {
    if (beforeEdit?.coalesce === coalesce) beforeEdit = undefined
  }

  /** Drops every step of a document whose copy is no longer the one they were made on. */
  function dropHistory(key: string): void {
    const others = (entries: readonly BuilderHistoryEntry[]) => entries.filter(entry => entry.key !== key)
    undoStack.value = others(undoStack.value)
    redoStack.value = others(redoStack.value)
    if (beforeEdit) beforeEdit = { ...beforeEdit, undo: others(beforeEdit.undo), redo: others(beforeEdit.redo) }
  }

  /** The last node moved among its siblings, and where to: for the editor to announce. */
  const moved = shallowRef<BuilderEditorMove>()

  /**
   * Moves a node to place `to` among its siblings (0 is the first), as a
   * change, however it was asked for: the toolbar, a shortcut or a drag.
   * Nothing happens where it cannot go (`moveBuilderNode`).
   */
  function move(key: string, nodeId: string, to: number): void {
    const copy = opened.value[key]?.copy
    if (!canEdit.value || !copy) return
    const next = moveBuilderNode(key, copy, nodeId, to)
    if (next === copy) return
    change(key, next)
    moved.value = { documentKey: key, nodeId, index: to, count: builderNodeSiblings(next, nodeId)!.length }
  }

  /** Takes back the last change, whichever document it was in. Answers that document's key. */
  function undo(): string | undefined {
    const entry = undoStack.value.at(-1)
    if (!canUndo.value || !entry) return undefined
    undoStack.value = undoStack.value.slice(0, -1)
    redoStack.value = [...redoStack.value, entry]
    setCopy(entry.key, entry.before)
    return entry.key
  }

  /** Makes the last undone change again. Answers that document's key. */
  function redo(): string | undefined {
    const entry = redoStack.value.at(-1)
    if (!canRedo.value || !entry) return undefined
    redoStack.value = redoStack.value.slice(0, -1)
    undoStack.value = [...undoStack.value, entry]
    setCopy(entry.key, entry.after)
    return entry.key
  }

  /** Records a save: Django's envelope, and the copy that save sent, which is now what the store holds. */
  function acceptSaved(key: string, meta: DocumentDetail, sent: BuilderWorkingCopy): void {
    const document = opened.value[key]
    if (document) put(key, { ...document, meta, saved: sent, completed: undefined })
  }

  /**
   * Takes a document as someone else saved it: their copy replaces this
   * editor's, and the history of that document is dropped, because undoing
   * into a copy that is no longer the base of anything would bring their
   * changes back as ours. Answers whether their copy could be opened.
   */
  function takeTheirs(key: string, meta: DocumentDetail): boolean {
    const document = documentOf(meta)
    if (!document) return false
    put(key, document)
    dropHistory(key)
    return true
  }

  /**
   * The draft revision of each named document as this editor holds it: what
   * the person reviewed. Read after the documents are saved (`settle`), so
   * their own saves count as reviewed and only someone else's do not. Every
   * named document must be open: a document the editor never showed was not
   * reviewed, and naming fewer than the request does is Django's 400.
   */
  function revisionsOf(keys: readonly string[]): Record<string, number> {
    return Object.fromEntries(keys.map((key) => {
      const document = opened.value[key]
      if (!document) throw new Error(`builder: ${key} is not open, so it was not reviewed`)
      return [key, document.meta.draftRevision]
    }))
  }

  /** Points the next save of a document at another revision: "keep mine" after a conflict. */
  function rebase(key: string, revision: number): void {
    const document = opened.value[key]
    if (document) put(key, { ...document, meta: { ...document.meta, draftRevision: revision } })
  }

  /**
   * Makes one of the store's own pages at `/<slug>`, empty or with what `start`
   * holds (`builderPageFromDesign`), and `title` as its title for search engines in the store's default language: a draft
   * saved against revision 0, which Django creates (at most
   * `BUILDER_MAX_PAGES`, its 400 `too_many_pages` past that). The page is
   * live only once published. Answers its key; a refusal is thrown for the
   * caller to say.
   */
  async function createPage(slug: string, title: string, start?: BuilderWorkingCopy): Promise<string> {
    const key = builderDocumentKey('page', slug)
    await $api(`/api/builder/documents/${encodeURIComponent(key)}/draft`, {
      method: 'PUT',
      headers: { 'If-Match': String(BUILDER_NEW_DOCUMENT_REVISION) },
      body: { draft: { sections: {}, order: [], ...start?.draft, settings: { seoTitle: title } }, i18n: start?.i18n ?? {} },
    })
    return key
  }

  /**
   * Deletes one of the store's own pages against the revision this editor
   * holds, which the caller has let its saves settle for: a released page
   * leaves the store with a new release. Its working copy and its undo
   * steps go with it, so an undo can never write the page back. A refusal
   * (Django's `page_in_use`, a conflict) is thrown and changes nothing here.
   */
  async function deletePage(key: string): Promise<void> {
    const revision = revisionsOf([key])[key]!
    await $api(`/api/builder/documents/${encodeURIComponent(key)}`, {
      method: 'DELETE',
      headers: { 'If-Match': String(revision) },
    })
    const { [key]: _, ...rest } = opened.value
    opened.value = rest
    dropHistory(key)
    documents.value = documents.value.filter(document => document.key !== key)
  }

  return {
    staffId,
    role,
    canEdit,
    documents,
    opened,
    status,
    pages,
    groups,
    madeGroups,
    theme,
    documentsWith,
    canUndo,
    canRedo,
    open,
    peek,
    refresh,
    change,
    forget,
    commit,
    moved,
    move,
    undo,
    redo,
    acceptSaved,
    takeTheirs,
    revisionsOf,
    rebase,
    createPage,
    deletePage,
  }
})
