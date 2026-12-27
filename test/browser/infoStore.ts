import type { IncomingMessage, ServerResponse } from 'node:http'
import { makeContentPage } from '../fixtures/contentPage'
import { makePromotion } from '../fixtures/promotion'
import { sendJson } from '../helpers/e2e'
import { realBlocks } from '../helpers/realBlocks'
import { WIDE_TEXTS, blogStoreUpstream } from './blogStore'
import { savedWith } from './listingStore'
import type { Saved } from './listingStore'
import { WIDE, sendSavedPage, wordOf } from './store'
import type { Design } from './store'

/**
 * Django's side of the offers, the gift cards, the loyalty programme, the texts
 * of the store, the messages and the 404 for the `browser` project: each page as
 * stores saved it, by the first word of the store's host (`wordOf`).
 */
const TEXT = (words: string) => `<h2>Άρθρο 1</h2><p>${words}</p>`
export const TERMS = 'Όσα συμφωνούμε όταν αγοράζεις.'
export const SHIPPING = 'Στέλνουμε σε δύο εργάσιμες.'
/** The day the terms last changed, as the page writes it; an order records the version of that text. */
export const TERMS_DATE = '5 Μαρτίου 2026'
export const TEXTS = [
  makeContentPage({ id: 2, slug: 'shipping', translations: { el: { title: 'Αποστολές', body: TEXT(SHIPPING) }, en: { title: 'Shipping', body: TEXT(SHIPPING) } } }),
  makeContentPage({ id: 1, slug: 'terms', updatedAt: '2026-03-05T08:00:00Z', contentHashes: { el: 'a'.repeat(64) }, translations: { el: { title: 'Όροι χρήσης', body: TEXT(TERMS) } } }),
]

const OFFER = 'Δώρο με κάθε θήκη'
export const TOKEN = 'k'.repeat(43)
/** The purchase a gift card's payment comes back with. */
const PURCHASE = 'a1b2c3d4-0000-4000-8000-000000000001'

interface InfoPage {
  template: string
  anchor: string
  address: string
  /** Its h1, and the words its working part always has, once each. */
  h1: string | Record<Design, string>
  holds: readonly string[] | Record<Design, readonly string[]>
  /** The page's h1 is always its own: no hero takes it. */
  ownsHeading?: true
  /** The working part comes before what a store adds. */
  first?: true
  /** The message takes neither a hero nor another page's part. */
  message?: true
  status?: 404
}
const each = <T>(platform: T, webside: T): Record<Design, T> => ({ default: platform, ekfyseosfyteias: platform, webside })
const message = { template: 'message', anchor: 'message_result', ownsHeading: true, first: true, message: true } as const

export const INFO_PAGES = {
  'the offers': { template: 'offers', anchor: 'offers_listing', address: '/offers', h1: 'Προσφορές', holds: [OFFER] },
  'the gift cards': { template: 'gift-cards', anchor: 'gift_card_purchase', address: '/gift-cards', h1: 'Δωροκάρτες', holds: ['Χρήση σε πολλές παραγγελίες'] },
  'the loyalty programme': { template: 'loyalty-program', anchor: 'loyalty_programme', address: '/loyalty-program', h1: each('Κάθε ευρώ σου κερδίζει πόντους.', 'Πρόγραμμα Επιβράβευσης'), holds: each(['Λήγουν οι πόντοι μου;'], ['1. Κερδίστε Πόντους']) },
  'the terms': { template: 'content-page', anchor: 'content_text', address: '/terms-of-use', h1: 'Όροι χρήσης', holds: [TERMS, TERMS_DATE], ownsHeading: true, first: true },
  'a text of the store': { template: 'content-page', anchor: 'content_text', address: '/info/shipping', h1: 'Αποστολές', holds: [SHIPPING], ownsHeading: true, first: true },
  'the newsletter\'s message': { ...message, address: `/newsletter/confirm/${TOKEN}`, h1: 'Επιβεβαίωση εγγραφής', holds: ['Πάτησε το κουμπί για να ολοκληρώσεις την εγγραφή σου στο ενημερωτικό δελτίο.'] },
  'the alert\'s message': { ...message, address: `/alerts/confirm/${TOKEN}`, h1: 'Επιβεβαίωση ειδοποίησης', holds: ['Πάτησε το κουμπί για να ξεκινήσει η ειδοποίησή σου για το προϊόν.'] },
  'the message that stops the mail': { ...message, address: `/email/unsubscribe/${TOKEN}`, h1: 'Διαγραφή από τα email', holds: ['Διαγραφή από αυτά τα email', 'Διαγραφή από όλα τα διαφημιστικά email'] },
  'the message of a paid gift card': { ...message, address: `/gift-cards/success?purchase=${PURCHASE}`, h1: 'Αγορά δωροκάρτας', holds: each(['Επιβεβαιώνουμε την πληρωμή σου…'], ['Επιβεβαίωση πληρωμής…']) },
  'the 404': { template: 'not-found', anchor: 'not_found', address: '/nothing-here', h1: each('Δεν βρήκαμε αυτή τη σελίδα.', '404'), holds: each(['Πήγαινε στο κατάστημα'], ['Χρήσιμες συμβουλές']), ownsHeading: true, first: true, status: 404 },
} as const satisfies Record<string, InfoPage>
export type InfoPageName = keyof typeof INFO_PAGES
export const infoPage = (name: InfoPageName): InfoPage => INFO_PAGES[name]
export const inDesign = <T>(value: T | Record<Design, T>, design: Design): T =>
  typeof value === 'object' && value !== null && 'webside' in value ? value[design] : value as T

const versioned = (type: string) => `${type}@${realBlocks.find(block => block.type === type)!.version}`
const HOURS = { type: versioned('business_hours'), settings: {} }
const SLIDER = { type: versioned('products_slider'), settings: { products: { mode: 'filter', ordering: 'newest', limit: 8 } } }
const listOf = <T>(results: T[]) => ({ count: results.length, links: { next: null, previous: null }, totalPages: 1, pageSize: 100, pageTotalResults: results.length, page: 1, results })
/** What was asked of Django by a visitor's button, by the store's host: opening a mail's address asks nothing. */
export const pressed: string[] = []
const WRITES: Record<string, unknown> = {
  [`/user/subscription/confirm/${TOKEN}`]: { status: 'confirmed', topic: 'Νέα' },
  [`/product/alert/confirm/${TOKEN}`]: { status: 'confirmed', kind: 'restock' },
  [`/emails/unsubscribe/${TOKEN}`]: { detail: 'ok' },
}

/** These pages' reads and writes, and for the rest the blog's, the shop's and the store's own. */
export function infoStoreUpstream(req: IncomingMessage, res: ServerResponse, url: URL): void {
  const path = url.pathname.replace('/api/v1', '')
  const saved = Object.values(INFO_PAGES).find(({ template }) => path === `/builder/published/${template}`)
  if (saved) {
    const { template, anchor } = saved
    // A 404 with the store's opening hours, far enough down to sleep until they are scrolled to.
    if (template === 'not-found' && wordOf(req) === 'open') return sendSavedPage(res, template, { missing: { type: 'not_found@1', settings: {} }, text: { type: 'rich_text@1', settings: { content: '<p>Κείμενο του καταστήματος.</p>'.repeat(80) } }, hours: HOURS })
    // A 404 that sells: the store's products under the message.
    if (template === 'not-found' && wordOf(req) === 'sells') return sendSavedPage(res, template, { missing: { type: 'not_found@1', settings: {} }, products: SLIDER })
    return sendSavedPage(res, template, savedWith((version = 1) => ({ type: `${anchor}@${version}`, settings: {} }))[wordOf(req) as Saved] ?? 404)
  }
  if (Object.hasOwn(WRITES, path) && req.method === 'POST') {
    pressed.push(`${req.headers['x-forwarded-host']} ${path}`)
    return sendJson(res, WRITES[path])
  }
  // The store of a design's own host keeps the texts and the offers it has.
  if (String(req.headers['x-forwarded-host']).split('.').length > 2) {
    const text = TEXTS.find(({ slug }) => path === `/content-page/${slug}`)
    if (text) return sendJson(res, wordOf(req) === WIDE_TEXTS ? { ...text, translations: { el: { ...text.translations.el, body: `${text.translations.el!.body}${WIDE}` } } } : text)
    if (path === '/content-page') return sendJson(res, listOf(TEXTS))
    if (path === '/promotion') return sendJson(res, [makePromotion({ id: 1, name: OFFER, trigger: 'AUTOMATIC', code: null })])
  }
  if (path === '/giftcard/purchase-status') return sendJson(res, { purchaseUuid: PURCHASE, status: 'PAID' })
  blogStoreUpstream(req, res, url)
}
