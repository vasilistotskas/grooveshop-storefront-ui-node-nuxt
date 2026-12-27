import type { IncomingMessage, ServerResponse } from 'node:http'
import type { BrowserContext } from 'playwright-core'
import type { BuilderNode } from '../../shared/types/builder'
import { makeCart } from '../fixtures/cart'
import { fixtureUuid } from '../fixtures/product'
import { sendJson } from '../helpers/e2e'
import { accountStoreUpstream } from './accountStore'
import { savedWith } from './listingStore'
import type { Saved } from './listingStore'
import { hostOf, sendSavedPage, wordOf } from './store'
import type { Design } from './store'

/**
 * Django's side of the cart for the `browser` project: the cart in each state a
 * visitor can have it, by the id in their cookie, and its page as stores saved
 * it, by the first word of the store's host (`wordOf`).
 */
const CARTS = {
  full: makeCart({ uuid: fixtureUuid(2, 11), items: [{ id: 1, quantity: 1, product: { id: 1 } }, { id: 2, quantity: 2, product: { id: 2 } }] }),
  empty: makeCart({ uuid: fixtureUuid(2, 12), items: [] }),
  soldOut: makeCart({ uuid: fixtureUuid(2, 13), items: [{ id: 1, quantity: 3, product: { id: 1, stock: 1 } }, { id: 2, quantity: 1, product: { id: 2, stock: 0 } }] }),
}
export type CartState = keyof typeof CARTS
export const CART_STATES = Object.keys(CARTS) as CartState[]

/** The cookie of whoever holds a cart, for a request without a browser. */
export const cartCookie = (state: CartState) => `cart-id=${CARTS[state].uuid}`

/** Gives `visitor` a cart in the store at `origin`. */
export const holdCart = (visitor: BrowserContext, origin: string, state: CartState) =>
  visitor.addCookies([{ name: 'cart-id', value: CARTS[state].uuid, url: origin }])

export const WORDS = { below: 'Κάτω από το καλάθι', last: 'Τελευταία ενότητα', badge: 'Δώρο συσκευασίας', banner: 'Ένα πανό' } as const
const text = (content: string): BuilderNode => ({ type: 'rich_text@1', settings: { content } })
const anchor = (version = 1): BuilderNode => ({ type: `cart_main@${version}`, settings: {} })
const withBadge: BuilderNode = {
  ...anchor(),
  blocks: { 'cart-extras': { type: 'element_group@1', settings: {}, blocks: { badge: { type: 'badge@1', settings: { label: WORDS.badge } } }, blockOrder: ['badge'] } },
  blockOrder: ['cart-extras'],
}
const suggestions: BuilderNode = { type: 'product_suggestions@1', settings: {} }
const banner: BuilderNode = { type: 'cta_banner@1', settings: { title: WORDS.banner } }
const below = text(`<p>${WORDS.below}</p>`)
/** More than a window of text. */
const long = text('<p>Κείμενο του καταστήματος.</p>'.repeat(60))
const last = text(`<p>${WORDS.last}</p>`)

const PAGES: Record<string, Record<string, BuilderNode> | number> = {
  ...savedWith(anchor),
  /** Everything a cart takes, and far more than a window of it. */
  long: { cart: withBadge, below, suggestions, long, last },
  /** A line or two. */
  short: { cart: anchor(), last },
  /** A section between two others, whose script the test replaces. */
  faulty: { cart: anchor(), below, banner, last },
  /** The document is held back, in each store whose word begins so: the server keeps it once it came. */
  slow: { cart: anchor(), below },
  /** The suggestions are held back. */
  waits: { cart: anchor(), below, suggestions, long, last },
}
export const CART_PAGES = Object.keys(savedWith(anchor)) as Saved[]
/** The answers Django holds back, by the store's host, until the test lets go of them (`letGo`). */
const held = new Map<string, (() => void)[]>()
const letGoOf = new Set<string>()
const heldBack = (word: string, path: string) => (word.startsWith('slow-') && path === '/builder/published/cart') || (word === 'waits' && path === '/recommendations')
/** Has what Django holds back answered, in the store `word` of `design`, and whatever it is asked there from now on. */
export function letGo(design: Design, word: string): void {
  const host = `${word}.${hostOf(design)}`.toLowerCase()
  letGoOf.add(host)
  held.get(host)?.forEach(answer => answer())
  held.delete(host)
}

/** The cart's reads, and for the rest the account's and the store's own. */
export function cartStoreUpstream(req: IncomingMessage, res: ServerResponse, url: URL): void {
  const path = url.pathname.replace('/api/v1', '')
  const word = wordOf(req)
  if (path === '/cart' && req.method === 'GET') {
    return sendJson(res, Object.values(CARTS).find(({ uuid }) => uuid === req.headers['x-cart-id']) ?? CARTS.full)
  }
  if (path === '/recommendations/events') return sendJson(res, { detail: 'ok', impressionId: fixtureUuid(8, 1) })
  const answer = path === '/builder/published/cart'
    ? () => sendSavedPage(res, 'cart', PAGES[word.replace(/^slow-.*/, 'slow')] ?? 404)
    : () => accountStoreUpstream(req, res, url)
  const host = String(req.headers['x-forwarded-host']).split(':')[0]!
  if (heldBack(word, path) && !letGoOf.has(host)) held.set(host, [...held.get(host) ?? [], answer])
  else answer()
}
