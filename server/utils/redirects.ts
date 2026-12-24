import { defineCachedFunction } from 'nitropack/runtime'
import { useRuntimeConfig } from 'nuxt/server'
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from '../../i18n/locales'
import { localizedPath } from '../../shared/i18n/localeFromPath'
import { hashedCacheKey } from './cacheKey'

/** A store's active redirects, keyed by the old path as `normaliseRedirectPath` reads it. */
export type RedirectMap = Readonly<Record<string, { to: string, permanent: boolean }>>

export interface Redirect {
  location: string
  status: 301 | 302
}

/**
 * The rules below are Django's (`src/redirects/paths.py`), which stores the
 * old addresses by them and checks loops and chains with them;
 * `test/fixtures/redirects/redirect-cases.json` holds the cases both run.
 */
const PREFIXED_LOCALES = SUPPORTED_LOCALES.filter(locale => locale !== DEFAULT_LOCALE)

/**
 * The form a request is looked up in: percent-decoded, lower case, Unicode
 * NFC, without a query or a closing slash. `null` for what is no path.
 */
export function normaliseRedirectPath(raw: string): string | null {
  const path = raw.split(/[?#]/, 1)[0] ?? ''
  if (!path.startsWith('/')) return null
  let decoded: string
  try {
    decoded = decodeURIComponent(path)
  }
  catch {
    return null
  }
  if (/\p{Cc}/u.test(decoded)) return null
  return decoded.toLowerCase().normalize('NFC').replace(/\/+$/, '') || '/'
}

/** A normalised path as its language prefix, if it has one, and the rest. */
function splitPrefix(path: string): { locale: string | null, rest: string } {
  for (const locale of PREFIXED_LOCALES) {
    const prefix = localizedPath(locale, '/')
    if (path === prefix || path.startsWith(`${prefix}/`)) {
      return { locale, rest: path.slice(prefix.length) || '/' }
    }
  }
  return { locale: null, rest: path }
}

/** `target` in the language of `locale`; one that names a language keeps it. */
function inLocale(locale: string, target: string): string {
  const cut = target.search(/[?#]/)
  const path = cut === -1 ? target : target.slice(0, cut)
  if (splitPrefix(normaliseRedirectPath(path) ?? '/').locale) return target
  return `${localizedPath(locale, path)}${target.slice(path.length)}`
}

/** `target` with the request's `query` joined after its own. */
function withQuery(target: string, query: string): string {
  if (!query) return target
  const [reference = '', ...fragment] = target.split('#')
  const joined = `${reference}${reference.includes('?') ? '&' : '?'}${query}`
  return [joined, ...fragment].join('#')
}

/**
 * Where the store's redirects send `asked` (a request path with its query),
 * or `null`. An old address without a language prefix also answers under
 * each prefix; in a language the store serves the target gets that prefix,
 * in one it does not the target stays as it is, since the store has no page
 * there.
 */
export function findRedirect(
  redirects: RedirectMap,
  asked: string,
  servedLocales: readonly string[],
): Redirect | null {
  const path = normaliseRedirectPath(asked)
  if (path === null) return null

  let entry = Object.hasOwn(redirects, path) ? redirects[path] : undefined
  let target = entry?.to
  if (!entry) {
    const { locale, rest } = splitPrefix(path)
    if (!locale || splitPrefix(rest).locale || !Object.hasOwn(redirects, rest)) return null
    entry = redirects[rest]!
    target = servedLocales.includes(locale) ? inLocale(locale, entry.to) : entry.to
  }

  const query = asked.split('#', 1)[0]!.split('?').slice(1).join('?')
  return { location: withQuery(target!, query), status: entry.permanent ? 301 : 302 }
}

/**
 * Whether `location` stays on the store. Django refuses anything else; this
 * is the second lock, since a `Location` of `//host` or `/\host` leaves it.
 */
export function isStorePath(location: string): boolean {
  return location.startsWith('/') && !location.startsWith('//') && !location.includes('\\')
}

/**
 * The store's redirects, from Django and kept for every pod. Django names
 * this function in the purge it sends after an edit
 * (`src/redirects/cache_surfaces.py`, `cache:nitro:functions:redirectMap*`):
 * rename it and an edit stops reaching visitors until the TTL runs out. The
 * key holds the host as a segment of its own, so that purge is the store's
 * alone. A stale map is served while it is read again, so a Django outage
 * keeps the last one.
 */
export const readRedirectMap = defineCachedFunction(
  async (tenantHost: string): Promise<RedirectMap> => {
    const response = await backendFetchFor({ tenantHost })(`${useRuntimeConfig().apiBaseUrl}/redirects`)
    return await parseDataAs(response, zApiV1RedirectsRetrieveResponse)
  },
  {
    name: 'redirectMap',
    maxAge: 60 * 5,
    staleMaxAge: 60 * 60,
    swr: true,
    getKey: (tenantHost: string) => hashedCacheKey(`${tenantHost}:redirects`),
  },
)
