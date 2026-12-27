import { splitLocale } from '../i18n/localeFromPath'
import { BUILDER_PRIVATE_ROUTE, BUILDER_PRIVATE_STATE_QUERY } from '../constants/builderEditor'

interface PrivatePage {
  /** The page's own address, without a locale prefix. What holds of that page by its path (the features it needs, that it is a sign-in page) holds of its preview. */
  address: `/${string}`
  /** Who the preview is drawn for. */
  visitor: 'guest' | 'customer'
  /** The states the editor can show it in (`BUILDER_PRIVATE_STATE_QUERY`), the first one unasked; left out, it has one. */
  states?: readonly PrivatePageState[]
  /** The template draws other pages too, which have no preview of their own: the editor says so. */
  oneOfMany?: true
}

/** What the sample visitor's cart is: with products in it, empty, or with products that ran out since. */
export type PrivatePageState = 'full' | 'empty' | 'sold-out'

/**
 * The private pages of a store (the cart, the checkout, the order confirmation, the account, the
 * sign-in) as the page editor shows them: at an address of their own,
 * `/_builder/template/<key>`, on sample data, with no visitor behind them.
 *
 * The address is an `alias` of the real page's file, so what is drawn there is
 * that page: its shell, its layout, its middleware and its route name. Only
 * who is there differs, and three rules keep the signed-in person out:
 *
 * 1. the server draws it as a page Nitro caches (`SWR_ROUTE_PATTERN_RULES`),
 *    so the render is handed no cookie, and refuses to draw it any other way
 *    (`app/private-preview/server.ts`);
 * 2. the browser sends no cookie and reads none, nor any storage: the first
 *    script of the page replaces them (`app/private-preview/guard.js`);
 * 3. every request is answered from a table (`app/private-preview/requests.ts`):
 *    a sample, or a public read of the store. Anything else throws, and the
 *    editor names it.
 *
 * The first two keep the person's cookies off every request, each on its side;
 * the third decides what is asked at all, and counts on them for one read
 * (`STORE_READS`).
 *
 * The address is a page of its own, never a place inside the store's app: a link
 * there loads it anew (`app/middleware/0.private-preview.global.ts`). It has one
 * spelling (`server/middleware/4.private-preview-address.ts`).
 *
 * `test/browser/privatePreview.spec.ts` opens each as a signed-in person.
 */
export const PRIVATE_PAGES = {
  'cart': { address: '/cart', visitor: 'guest', states: ['full', 'empty', 'sold-out'] },
  'checkout': { address: '/checkout', visitor: 'guest' },
  'checkout-success': { address: '/checkout/success', visitor: 'guest' },
  'account': { address: '/account', visitor: 'customer' },
  // The orders stand for every page of the account but the overview.
  'account-page': { address: '/account/orders', visitor: 'customer', oneOfMany: true },
  // The first page of each stands for the others: their codes, their second step, a new password.
  'sign-in': { address: '/account/login', visitor: 'guest', oneOfMany: true },
  'sign-up': { address: '/account/signup', visitor: 'guest', oneOfMany: true },
} as const satisfies Readonly<Record<string, PrivatePage>>

export type PrivatePageKey = keyof typeof PRIVATE_PAGES

/** Whether a template's name is a private page's. */
export const isPrivatePageKey = (key: string): key is PrivatePageKey => Object.hasOwn(PRIVATE_PAGES, key)

/** The private page a path (with or without its query) previews, in any language, or `undefined` for any other address. */
export function privatePreviewOf(path: string): PrivatePageKey | undefined {
  const { route } = splitLocale(path.split(/[?#]/, 1)[0] ?? '')
  if (!route.startsWith(`${BUILDER_PRIVATE_ROUTE}/`)) return undefined
  const key = route.slice(BUILDER_PRIVATE_ROUTE.length + 1)
  return isPrivatePageKey(key) ? key : undefined
}

/** The states a private page can be previewed in; none for a page with one. */
export function privatePageStates(name: string): readonly PrivatePageState[] {
  if (!isPrivatePageKey(name)) return []
  const page: PrivatePage = PRIVATE_PAGES[name]
  return page.states ?? []
}

/** Whether a template's preview shows one of the pages it draws, and stands for the others. */
export const privatePageIsOneOfMany = (name: string): boolean => isPrivatePageKey(name) && 'oneOfMany' in PRIVATE_PAGES[name]

/** The state a preview's address (with its query) asks for: one its page has, else `full`. */
export function privatePreviewState(path: string): PrivatePageState {
  const asked = new URLSearchParams(path.split('#', 1)[0]!.split('?').slice(1).join('?')).get(BUILDER_PRIVATE_STATE_QUERY)
  return privatePageStates(privatePreviewOf(path) ?? '').find(state => state === asked) ?? 'full'
}

/** Where the editor previews the private page of a template's name, without a locale prefix, or `undefined` for any other template. */
export function privatePreviewPath(name: string): `/${string}` | undefined {
  return isPrivatePageKey(name) ? `${BUILDER_PRIVATE_ROUTE}/${name}` : undefined
}
