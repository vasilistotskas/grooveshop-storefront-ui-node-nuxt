import type { IncomingMessage, ServerResponse } from 'node:http'
import type { BuilderDocument } from '../../shared/types/builder'
import { sendJson } from '../helpers/e2e'
import { browserStoreUpstream, hostOf } from './store'
import type { Design } from './store'

/**
 * Django's side of the page editor for the `browser` project: one staff
 * member and the contact page of each store, saved before the page had a
 * working part of its own. It keeps what the editor saves and publishes, and
 * refuses a page without its form, or with it hidden, as Django does.
 */
export const OLD_TEXT = 'Καλέστε μας όποτε θέλετε'
const OLD_PAGE: BuilderDocument = { sections: { text: { type: 'rich_text@1', settings: { content: `<p>${OLD_TEXT}</p>` } } }, order: ['text'] }

const KEY = 'template:contact'
const WHEN = '2026-12-24T10:00:00+02:00'

interface EditedPage {
  revision: number
  draft: BuilderDocument
  published: BuilderDocument
  /** The orders of the drafts saved, first to last. */
  saves: string[][]
  /** The code the next save is refused with, about the form. */
  refuse?: { code: string, path: string }
}
const pages = new Map<string, EditedPage>()

export function editedPage(design: Design): EditedPage {
  const host = hostOf(design)
  if (!pages.has(host)) pages.set(host, { revision: 1, draft: OLD_PAGE, published: OLD_PAGE, saves: [] })
  return pages.get(host)!
}

const listed = <T>(results: T[]) => ({ count: results.length, links: { next: null, previous: null }, totalPages: 1, pageSize: 100, pageTotalResults: results.length, page: 1, results })
const row = (page: EditedPage) => ({
  key: KEY,
  kind: 'template',
  draftRevision: page.revision,
  updatedAt: WHEN,
  updatedBy: null,
  publishedVersion: 1,
  hasUnpublishedChanges: JSON.stringify(page.draft) !== JSON.stringify(page.published),
})
const detail = (page: EditedPage) => ({ ...row(page), draft: page.draft, i18n: {}, draftCatalogueHash: 'h' })
const release = (document: BuilderDocument) => ({
  release: 1,
  locale: 'el',
  embeddedVideos: [],
  theme: null,
  groups: {},
  page: { key: KEY, version: 1, settings: {}, ...document },
})

/** Why Django does not take a draft of the contact page, or nothing. */
function refusalOf(page: EditedPage, draft: BuilderDocument): { code: string, path: string } | undefined {
  const forms = draft.order.filter(id => draft.sections[id]!.type.startsWith('contact_form@'))
  if (forms.length === 0) return { code: 'anchor_missing', path: '/sections' }
  if (draft.sections[forms[0]!]!.disabled) return { code: 'anchor_hidden', path: `/sections/${forms[0]}/disabled` }
  return page.refuse
}

const invalid = ({ code, path }: { code: string, path: string }) => ({
  detail: 'The document is not valid.',
  code: 'invalid_document',
  errors: [{ document: KEY, path, code, message: 'Django\'s own words.', params: { type: 'contact_form', template: 'contact' } }],
})

const bodyOf = async <T>(req: IncomingMessage): Promise<T> => {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  return JSON.parse(Buffer.concat(chunks).toString('utf-8')) as T
}

/** The editor's calls and the contact page; anything else is the store's own. */
export function editorStoreUpstream(req: IncomingMessage, res: ServerResponse, url: URL): void {
  void answer(req, res, url).then((answered) => {
    if (!answered) browserStoreUpstream(req, res, url)
  })
}

async function answer(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
  const design = String(req.headers['x-forwarded-host']).split('.')[0] as Design
  const call = `${req.method} ${decodeURIComponent(url.pathname.replace('/api/v1', ''))}`
  const page = editedPage(design)
  const answers: Record<string, () => unknown> = {
    'POST /builder/staff-session': () => ({ token: 'staff-token', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), staff: { id: 7, name: 'Μαρία', role: 'admin' } }),
    'GET /builder/documents': () => listed([row(page)]),
    [`GET /builder/documents/${KEY}`]: () => detail(page),
    'GET /builder/published/contact': () => release(page.published),
    'POST /builder/presence': () => ({ documents: {} }),
    'GET /whats-new/summary': () => ({ unread: 0, url: 'https://admin.example.com/whats-new/' }),
    'GET /builder/assistant': () => ({ available: false, settingsUrl: null, budget: { exhausted: false, resetsAt: WHEN } }),
    'GET /builder/schedules': () => listed([]),
    'POST /builder/publish/check': () => ({ ok: true, changed: [KEY], problems: [] }),
  }
  if (answers[call]) {
    sendJson(res, answers[call]())
    return true
  }
  if (call === 'POST /builder/preview/resolve') {
    const { documents } = await bodyOf<{ documents: Record<string, { draft: BuilderDocument }> }>(req)
    sendJson(res, release(documents[KEY]!.draft))
    return true
  }
  if (call === `PUT /builder/documents/${KEY}/draft`) {
    const { draft } = await bodyOf<{ draft: BuilderDocument }>(req)
    const refusal = refusalOf(page, draft)
    if (refusal) {
      sendJson(res, invalid(refusal), 400)
      return true
    }
    Object.assign(page, { draft, revision: page.revision + 1 })
    page.saves.push(draft.order)
    sendJson(res, detail(page))
    return true
  }
  if (call === 'POST /builder/publish') {
    page.published = page.draft
    sendJson(res, { id: 2, number: 2, publishedAt: WHEN, publishedBy: null, note: '', rolledBackFrom: null, versions: {}, documents: [] })
    return true
  }
  return false
}
