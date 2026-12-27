import type { BuilderNode } from '../../shared/types/builder'
import { PAGE_ANCHORS, PRIVATE_PAGE_SECTIONS } from '../../shared/utils/staticLayoutRoutes'
import type { FramedPageType } from '../../shared/utils/staticLayoutRoutes'
import { BROWSER_ACCEPT, requestAs } from '../helpers/e2e'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { NO_APP } from './accountStore'
import { savedWith } from './listingStore'
import type { Saved } from './listingStore'
import { heldAnswers, mainOf } from './sectionsBelow'
import { LONG_WORD, WIDE, documentOf, faults, sendSavedPage, wordOf } from './store'
import type { Design } from './store'
import type { Storefront } from './storefront'

/**
 * The templates whose pages are drawn as they are (`Storefront/FramedPage.vue`: the
 * checkout, its confirmation, the account, the sign-in), as stores saved them, by the first word of the store's
 * host (`wordOf`), and what is asked of those pages whichever frame it is.
 */
export const WORDS = { below: 'Κάτω από τη σελίδα', last: 'Τελευταία ενότητα', banner: 'Ένα πανό' } as const
const text = (content: string): BuilderNode => ({ type: 'rich_text@1', settings: { content } })
const below = text(`<p>${WORDS.below}</p>`)
const last = text(`<p>${WORDS.last}</p>`)
const banner: BuilderNode = { type: 'cta_banner@1', settings: { title: WORDS.banner } }
/** More than a window of text. */
const long = text('<p>Κείμενο του καταστήματος.</p>'.repeat(60))
/** One of every section a private page takes, with all it can hold. */
const everySection = (word?: string) => Object.fromEntries(PRIVATE_PAGE_SECTIONS.flatMap(type => Object.entries(documentOf(type, 'page', word === undefined ? {} : { word, parts: { avatar: { text: 'ΑΒ' } } }, type).sections)))
const everything = everySection()
/** Bands whose every button, their own, those beside it and those among the extras, does something with a product instead of leading somewhere. */
const acting = Object.assign({}, ...(['addToCart', 'addToFavourites'] as const).flatMap(kind => (['cta_banner', 'media_text'] as const).map(type =>
  documentOf(type, 'page', { parts: { button: { to: undefined, action: { kind, product: 2 } } } }, `${type}_${kind}`).sections))) as Record<string, BuilderNode>

/** What a store saved, by its word: a page's sections, or the status of an answer without them. */
const pagesOf = (anchor: (version?: number) => BuilderNode) => new Map<string, Record<string, BuilderNode> | number>(Object.entries({
  ...savedWith(anchor),
  long: { page: anchor(), below, long, last },
  short: { page: anchor(), last },
  /** What the store with a customer without an app saved. */
  [NO_APP]: { page: anchor(), last },
  /** A section between two others, whose script the test replaces. */
  faulty: { page: anchor(), below, banner, last },
  slow: { page: anchor(), below },
  wide: { page: anchor(), wide: text(WIDE), ...everySection(LONG_WORD), last },
  everything: { page: anchor(), ...everything, last },
  acting: { page: anchor(), ...acting, last },
}))
export const FRAMED_SAVED = Object.keys(savedWith(() => text(''))) as Saved[]

/** Django with `templates` as those stores saved them, and `rest` for whatever else it is asked. The document of a store whose word begins with `slow-` is held until `letGo`. */
export function framedStore(templates: readonly FramedPageType[], rest: FakeDjangoHandler) {
  const { hold, letGo } = heldAnswers()
  const saved = new Map(templates.map(template => [template, pagesOf((version = 1) => ({ type: `${PAGE_ANCHORS[template]}@${version}`, settings: {} }))]))
  const upstream: FakeDjangoHandler = (req, res, url) => {
    const template = templates.find(name => url.pathname.endsWith(`/builder/published/${name}`))
    if (!template) return rest(req, res, url)
    const word = wordOf(req)
    const answer = () => sendSavedPage(res, template, saved.get(template)!.get(word.replace(/^slow-.*/, 'slow')) ?? 404)
    if (word.startsWith('slow-')) hold(req, answer)
    else answer()
  }
  return { upstream, letGo }
}

/** The room the server keeps for the sections; a page it does not draw has them wait for it. */
export const PLACE = /<div class="h-lvh overflow-clip"[^>]*>(?:<span><\/span>|<!---->)<\/div>/

/** The server's HTML of `path` for who has `cookie`, at the store `word`, and its main part. */
export async function framedHtml(storefront: Storefront, design: Design, path: string, cookie: string | undefined, word?: string) {
  const { hostname, port } = new URL(storefront.url(design, '/', word))
  const { statusCode, body, headers } = await requestAs(new URL(path, `http://127.0.0.1:${port}`), hostname, { ...BROWSER_ACCEPT, ...(cookie && { cookie }) })
  return { statusCode, main: mainOf(body), body, cached: headers['cache-control'] }
}

/** What was answered wrongly, but for these stores' pages that fail, or are late, on purpose: the sections that threw, and the rest. */
export function framedFaults() {
  const lines = [...faults].filter(line => !/"tenantName":"(?:unreadable|strangers|slow-[a-z\d]+|fails-[a-z]+)\./i.test(line) && !/builder\/published\/[\w-]+\?locale=(?:el|en)\\*": 503/.test(line))
  const thrown = lines.filter(line => line.includes('a fault in a section'))
  return { thrown, others: lines.filter(line => !thrown.includes(line)) }
}
