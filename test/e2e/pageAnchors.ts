import type { IncomingMessage, ServerResponse } from 'node:http'
import { describe, expect, it } from 'vitest'
import { Window } from 'happy-dom'
import { PAGE_ANCHORS, staticLayoutPath } from '../../shared/utils/staticLayoutRoutes'
import type { AnchoredPageType } from '../../shared/utils/staticLayoutRoutes'
import { storeWithFeatures } from '../fixtures/tenantConfig'
import { BROWSER_ACCEPT, requestWithHost, sendJson } from '../helpers/e2e'
import { markupWithoutScriptsAndStyles } from '../helpers/html'

/**
 * Is a page's working part there whatever the store saved, and whatever the
 * read answered? Asked of a real server render: what the server leaves out of
 * a document (a version it does not know) and what the page puts back are two
 * halves on two sides of a request.
 *
 * Registered by test/e2e/storefront.spec.ts; the harness is
 * test/helpers/e2e.ts.
 */
const SCHEMAS = { default: 'test', webside: 'webside', fyteia: 'ekfyseosfyteias' } as const
type Design = keyof typeof SCHEMAS
const DESIGNS = Object.keys(SCHEMAS) as Design[]
// The pages with an address of their own whose working part is a form; the others are drawn in `test/browser/productPage.spec.ts`, `listingPages.spec.ts`, `blogPages.spec.ts` and `signInPages.spec.ts`.
const PAGES = (Object.entries(PAGE_ANCHORS) as [AnchoredPageType, string][]).filter(([page, anchor]) => anchor.endsWith('_form') && staticLayoutPath(page))

const STORE_TEXT = 'Ενότητα του καταστήματος'
const text = { type: 'rich_text@1', settings: { content: `<p>${STORE_TEXT}</p>` } }

/** What Django holds for each page of an anchor, by the host's first word: a document's sections, or the status of an answer without one. */
const SAVED = new Map(PAGES.map(([page, anchor]) => {
  const form = { type: `${anchor}@1`, settings: {} }
  return [page, new Map<string, Record<string, unknown> | number>([
    ['never', 404],
    ['unreadable', 503],
    ['without', { own: text }],
    ['newer', { own: text, form: { type: `${anchor}@99`, settings: {} } }],
    ['first', { form, own: text }],
    ['twice', { form, own: text, again: form }],
    ['strangers', {
      own: text,
      form,
      ...Object.fromEntries(Object.values(PAGE_ANCHORS).filter(other => other !== anchor).map(other => [other, { type: `${other}@1`, settings: {} }])),
    }],
  ])]
}))

const hostOf = (saved: string, design: Design) => `${saved}-anchor-${design}.localhost`
const HOST = /^(\w+)-anchor-(\w+)\.localhost$/

/** The stores' upstream: every feature on, and the pages of an anchor as the host says; everything else falls through to the page-render stub. */
export function pageAnchorsUpstream(req: IncomingMessage, res: ServerResponse, url: URL): boolean {
  const [, resolved, design] = HOST.exec(url.searchParams.get('domain') ?? '') ?? []
  if (url.pathname.endsWith('/tenant/resolve') && resolved) {
    sendJson(res, { ...storeWithFeatures([], hostOf(resolved, design as Design)), schemaName: SCHEMAS[design as Design] })
    return true
  }
  const saved = HOST.exec(String(req.headers['x-forwarded-host']))?.[1]
  const pageType = url.pathname.match(/\/builder\/published\/(.+)$/)?.[1]
  const answer = SAVED.get(pageType ?? '')?.get(saved ?? '')
  if (answer === undefined) return false

  if (typeof answer === 'number') {
    sendJson(res, { detail: 'No page.', ...(answer === 404 && { code: 'page_not_published' }) }, answer)
    return true
  }
  sendJson(res, {
    release: 1,
    locale: 'el',
    embeddedVideos: [],
    theme: null,
    groups: {},
    page: { key: `template:${pageType}`, version: 1, settings: {}, sections: answer, order: Object.keys(answer) },
  })
  return true
}

/** The page's title as the server sends it, which a form writes into the head, without the store's name after it. */
const titleOf = (html: string) => html.match(/<title>([^<|]*) \| [^<|]*<\/title>/)?.[1]

/** What the page's own content holds, in order: the store's section and the form. */
function drawn(html: string): string[] {
  const { document } = new Window()
  document.write(markupWithoutScriptsAndStyles(html))
  return [...document.querySelectorAll('#main-content form, #main-content p')]
    .flatMap(node => node.tagName === 'FORM' ? ['form'] : node.textContent === STORE_TEXT ? ['text'] : [])
}

export function describePageAnchors(): void {
  describe.each(DESIGNS)('the working part of a page, in the design %s', (design) => {
    it.each([
      ['was never built', 'never', ['form']],
      ['cannot be read', 'unreadable', ['form']],
      ['was saved without it', 'without', ['text', 'form']],
      ['holds a version this server does not know', 'newer', ['text', 'form']],
      ['has it above the store\'s sections', 'first', ['form', 'text']],
      ['holds it twice', 'twice', ['form', 'text']],
      ['holds the working parts of other pages', 'strangers', ['text', 'form']],
    ])('is there once when the page %s', async (_what, saved, expected) => {
      for (const [pageType] of PAGES) {
        const { statusCode, body } = await requestWithHost(`/${pageType}`, hostOf(saved, design), BROWSER_ACCEPT)
        expect(statusCode, `${pageType} ${body.slice(0, 600)}`).toBe(200)
        expect(drawn(body), pageType).toEqual(expected)
      }
    }, 120000)

    it('keeps its title when the page holds the working parts of other pages', async () => {
      const titles = (saved: string) => Promise.all(PAGES.map(async ([pageType]) => titleOf((await requestWithHost(`/${pageType}`, hostOf(saved, design), BROWSER_ACCEPT)).body)))
      const own = await titles('never')

      expect(new Set(own).size).toBe(PAGES.length)
      expect(await titles('strangers')).toEqual(own)
    }, 120000)
  })
}
