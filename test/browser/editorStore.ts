import type { IncomingMessage, ServerResponse } from 'node:http'
import { builderTranslatedSettings } from '../../app/utils/builderTranslation'
import type { BuilderDocument, BuilderNode } from '../../shared/types/builder'
import type { BuilderOverlay } from '../../shared/types/builderEditor'
import { groupAnchor } from '../../shared/utils/sectionGroups'
import { PAGE_ANCHORS, STATIC_LAYOUT_PAGE_TYPES } from '../../shared/utils/staticLayoutRoutes'
import type { AnchoredPageType, StaticLayoutPageType } from '../../shared/utils/staticLayoutRoutes'
import { makeEmptyBrandGuide } from '../fixtures/brandGuide'
import { sendJson } from '../helpers/e2e'
import { TEXTS, infoStoreUpstream } from './infoStore'
import { hostOf } from './store'
import type { Design } from './store'

/**
 * Django's side of the page editor for the `browser` project: one staff
 * member, the contact page of each store, saved before the page had a working
 * part of its own, and the feedback and withdrawal pages, which nobody has
 * saved, and the pages of the products, the categories, the search, the blog, the offers, the gift cards, the loyalty programme, the texts, the messages and the 404, which nobody has either. It keeps what the editor saves and publishes, creates a page with its
 * first save, and refuses one without its form, or with it hidden, as Django
 * does.
 */
export const OLD_TEXT = 'Καλέστε μας όποτε θέλετε'
const OLD_PAGE: BuilderDocument = { sections: { text: { type: 'rich_text@1', settings: { content: `<p>${OLD_TEXT}</p>` } } }, order: ['text'] }

/** The ticket of a staff member who may look at the pages and change none. */
export const LOOKS_ONLY = 'looks-only'

const WHEN = '2026-12-24T10:00:00+02:00'

/** The section groups of each store, which nobody has saved. */
const GROUPS = ['header', 'mobile', 'footer'] as const
type Group = (typeof GROUPS)[number]
const isGroup = (key: string) => key.startsWith('group:')

interface EditedPage {
  key: string
  form?: string
  /** 0 until the first save creates it. */
  revision: number
  draft?: BuilderDocument
  /** The draft's texts in another language, as the editor saved them. */
  i18n: BuilderOverlay
  published?: BuilderDocument
  /** The orders of the drafts saved, first to last. */
  saves: string[][]
  /** The code the next save is refused with, about the form. */
  refuse?: { code: string, path: string }
}
const pages = new Map<string, EditedPage>()

export function editedPage(design: Design, name: StaticLayoutPageType): EditedPage {
  const id = `${hostOf(design)}/${name}`
  const stored = name === 'contact' ? { revision: 1, draft: OLD_PAGE, published: OLD_PAGE } : { revision: 0 }
  const form = Object.hasOwn(PAGE_ANCHORS, name) ? PAGE_ANCHORS[name as AnchoredPageType] : undefined
  if (!pages.has(id)) pages.set(id, { key: `template:${name}`, form, saves: [], i18n: {}, ...stored })
  return pages.get(id)!
}

export function editedGroup(design: Design, group: Group): EditedPage {
  const key = `group:${group}`
  const id = `${hostOf(design)}/${key}`
  if (!pages.has(id)) pages.set(id, { key, form: groupAnchor(group), saves: [], i18n: {}, revision: 0 })
  return pages.get(id)!
}

/** A page of the store's own, at `/<slug>`: there once an editor's first save makes it. */
export function madePage(design: Design, slug: string): EditedPage {
  const id = `${hostOf(design)}/page:${slug}`
  if (!pages.has(id)) pages.set(id, { key: `page:${slug}`, i18n: {}, saves: [], revision: 0 })
  return pages.get(id)!
}

const listed = <T>(results: T[]) => ({ count: results.length, links: { next: null, previous: null }, totalPages: 1, pageSize: 100, pageTotalResults: results.length, page: 1, results })
const row = (page: EditedPage) => ({
  key: page.key,
  kind: page.key.split(':')[0],
  draftRevision: page.revision,
  updatedAt: WHEN,
  updatedBy: null,
  agent: null,
  publishedVersion: page.published ? 1 : null,
  hasUnpublishedChanges: JSON.stringify(page.draft) !== JSON.stringify(page.published),
})
const detail = (page: EditedPage) => ({ ...row(page), draft: page.draft, i18n: page.i18n, draftCatalogueHash: 'h' })
/** A document in the language asked for, as Django resolves it: each text its translation, else the draft's own. */
function inLanguage({ draft, i18n }: { draft: BuilderDocument, i18n: BuilderOverlay }, locale: string): BuilderDocument {
  const read = (nodes: Record<string, BuilderNode>): Record<string, BuilderNode> => Object.fromEntries(Object.entries(nodes).map(([id, node]) =>
    [id, { ...node, settings: builderTranslatedSettings(node.settings, i18n[locale]?.[id]), ...(node.blocks && { blocks: read(node.blocks) }) }]))
  return { ...draft, sections: read(draft.sections) }
}
const release = (key: string, document: BuilderDocument, groups: Record<string, BuilderDocument> = {}) => ({
  release: 1,
  locale: 'el',
  embeddedVideos: [],
  theme: null,
  groups: Object.fromEntries(Object.entries(groups).map(([key, group]) => [key.split(':')[1], { key, version: 1, ...group }])),
  page: { key, version: 1, settings: {}, ...document },
})

/** Why Django does not take a draft of a page, or nothing. */
function refusalOf(page: EditedPage, draft: BuilderDocument): { code: string, path: string } | undefined {
  if (!page.form) return page.refuse
  const forms = draft.order.filter(id => draft.sections[id]!.type.startsWith(`${page.form}@`))
  if (forms.length === 0) return { code: 'anchor_missing', path: '/sections' }
  if (draft.sections[forms[0]!]!.disabled) return { code: 'anchor_hidden', path: `/sections/${forms[0]}/disabled` }
  return page.refuse
}

const invalid = (page: EditedPage, { code, path }: { code: string, path: string }) => ({
  detail: 'The document is not valid.',
  code: 'invalid_document',
  errors: [{ document: page.key, path, code, message: 'Django\'s own words.', params: { type: page.form, template: page.key.split(':')[1]! } }],
})

const bodyOf = async <T>(req: IncomingMessage): Promise<T> => {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  return JSON.parse(Buffer.concat(chunks).toString('utf-8')) as T
}

/** The editor's calls and the pages it edits; anything else is the store's own. */
export function editorStoreUpstream(req: IncomingMessage, res: ServerResponse, url: URL): void {
  void answer(req, res, url).then((answered) => {
    if (!answered) infoStoreUpstream(req, res, url)
  })
}

async function answer(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
  const design = String(req.headers['x-forwarded-host']).split('.')[0] as Design
  const call = `${req.method} ${decodeURIComponent(url.pathname.replace('/api/v1', ''))}`
  const groups = GROUPS.map(group => editedGroup(design, group))
  const [, named] = / \/builder\/documents\/page:([\w-]+)/.exec(call) ?? []
  if (named) madePage(design, named)
  const made = [...pages].filter(([id]) => id.startsWith(`${hostOf(design)}/page:`)).map(([, page]) => page)
  const edited = [...STATIC_LAYOUT_PAGE_TYPES.map(name => editedPage(design, name)), ...groups, ...made]
  const answers: Record<string, () => unknown> = {
    'GET /builder/documents': () => listed(edited.filter(page => page.revision > 0).map(row)),
    'POST /builder/presence': () => ({ documents: {} }),
    // Sent as an editor closes, which may be before another design's test looks at what went unanswered.
    'DELETE /builder/presence': () => ({}),
    'GET /whats-new/summary': () => ({ unread: 0, url: 'https://admin.example.com/whats-new/' }),
    'GET /builder/assistant': () => ({ available: false, settingsUrl: null, budget: { exhausted: false, resetsAt: WHEN } }),
    'GET /builder/brand-guide': () => makeEmptyBrandGuide(),
    'GET /builder/schedules': () => listed([]),
    'GET /content-page': () => listed([TEXTS[0]]),
    [`GET /content-page/${TEXTS[0]!.slug}`]: () => TEXTS[0],
    'POST /builder/publish/check': () => ({ ok: true, changed: [], problems: [] }),
  }
  if (answers[call]) {
    sendJson(res, answers[call]())
    return true
  }
  if (call === 'POST /builder/staff-session') {
    const { ticket } = await bodyOf<{ ticket: string }>(req)
    sendJson(res, { token: 'staff-token', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), staff: { id: 7, name: 'Μαρία', role: ticket === LOOKS_ONLY ? 'staff' : 'admin' } })
    return true
  }
  if (call === 'POST /builder/preview/resolve') {
    const { documents, locale } = await bodyOf<{ documents: Record<string, { draft: BuilderDocument, i18n: BuilderOverlay }>, locale: string }>(req)
    const [key, copy] = Object.entries(documents).find(([key]) => !isGroup(key))!
    sendJson(res, release(key, inLanguage(copy, locale), Object.fromEntries(Object.entries(documents).filter(([key]) => isGroup(key)).map(([key, group]) => [key, inLanguage(group, locale)]))))
    return true
  }
  if (call === 'POST /builder/publish') {
    const { documents } = await bodyOf<{ documents: string[] }>(req)
    for (const page of edited.filter(({ key }) => documents.includes(key))) page.published = page.draft
    sendJson(res, { id: 2, number: 2, publishedAt: WHEN, publishedBy: null, note: '', rolledBackFrom: null, versions: {}, documents: [] })
    return true
  }
  for (const page of edited) {
    if (call === `GET /builder/published/${page.key.split(':')[1]}` && page.published) {
      sendJson(res, release(page.key, page.published))
      return true
    }
    if (call === `GET /builder/documents/${page.key}` && page.revision > 0) {
      sendJson(res, detail(page))
      return true
    }
    if (call !== `PUT /builder/documents/${page.key}/draft`) continue
    const { draft, i18n } = await bodyOf<{ draft: BuilderDocument, i18n: BuilderOverlay }>(req)
    const refusal = refusalOf(page, draft)
    if (refusal) {
      sendJson(res, invalid(page, refusal), 400)
      return true
    }
    if (req.headers['if-match'] !== String(page.revision)) {
      sendJson(res, { detail: 'Someone saved it.', code: 'revision_conflict', currentRevision: page.revision, updatedBy: null, updatedAt: WHEN, agent: null }, 409)
      return true
    }
    Object.assign(page, { draft, i18n, revision: page.revision + 1 })
    page.saves.push(draft.order)
    sendJson(res, detail(page))
    return true
  }
  return false
}
