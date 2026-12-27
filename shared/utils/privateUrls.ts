import { splitLocale } from '~~/shared/i18n/localeFromPath'
import { siteUrl } from './url'

/**
 * The addresses that hold a secret: a key emailed to one person, or an order id
 * that opens a guest order without a login.
 *
 * Every tracker sends the page's address with its hits, and most offer no way
 * to change it. So no tracker runs while one of these is the address
 * (`useTrackingAllowed` in `app/composables/useStorageConsent.ts`). On 2026-11-06 a
 * password-reset key was seen reaching Google from webside this way.
 *
 * A new page with a secret in its path or query goes here, in small letters.
 * `test/unit/source-rules/private-urls.spec.ts` fails for a dynamic page named
 * as one that is not.
 */
const PRIVATE_PATHS: readonly RegExp[] = [
  /^\/account\/password\/reset\/key\/[^/]+$/,
  /^\/account\/provider\/callback$/,
  /^\/alerts\/confirm\/[^/]+$/,
  /^\/cart\/recover\/[^/]+$/,
  /^\/checkout\/checking$/,
  /^\/checkout\/success\/[^/]+$/,
  /^\/email\/unsubscribe\/[^/]+$/,
  /^\/newsletter\/confirm\/[^/]+$/,
]

/** Query parameters holding the address to go to next, as login's do. */
const NEXT_ADDRESS_PARAMS: readonly string[] = ['next', 'redirect']

/**
 * How deep an address is looked into: each address inside it (`next`) and each
 * encoding is one more. The app's own stay under it; one past it is private.
 */
const MAX_DEPTH = 5

/** `text` with its encoding taken off once: each run of `%XX` on its own, so one that is no text stays as it is and hides nothing beside it. */
const decodedOnce = (text: string): string => text.replace(/(?:%[\da-f]{2})+/gi, (run) => {
  try {
    return decodeURIComponent(run)
  }
  catch {
    return run
  }
})

/**
 * Whether this address (any locale, with or without its query and its
 * fragment) holds a secret. It is resolved as the browser does (`siteUrl`) and
 * its path read as the router does, in any letter case. The secret is as
 * readable to a tracker in an encoded spelling, so the path is looked at with
 * its encoding taken off too, and so is the path of each address inside it. The
 * query never is: `&next=` in what somebody searched for is their words.
 * What cannot be resolved, or is wrapped too deep, is taken for private.
 */
export function isPrivateUrl(address: string, depth = MAX_DEPTH): boolean {
  const url = siteUrl(address)
  if (!url || depth === 0) return true
  const { route } = splitLocale(url.pathname.toLowerCase())
  if (PRIVATE_PATHS.some(pattern => pattern.test(route))) return true
  const inside = NEXT_ADDRESS_PARAMS.flatMap(name => url.searchParams.getAll(name))
  const path = address.split(/[?#]/, 1)[0]!
  const decoded = decodedOnce(path)
  if (decoded !== path) inside.push(decoded)
  return inside.some(held => isPrivateUrl(held, depth - 1))
}
