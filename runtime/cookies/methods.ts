import { type Cookie, COOKIE_ID_SEPARATOR, type ModuleOptions } from './types'

// Plain functions of the options and nothing else: the server reads
// consent through them too (`server/utils/signupConsent.ts`), and it has
// no Nuxt app.

type Categories = Pick<ModuleOptions, 'cookies'>

export const getAllCookieIdsString = (moduleOptions: Categories) =>
  getCookieIds([
    ...moduleOptions.cookies.necessary,
    ...moduleOptions.cookies.optional,
  ]).join('')

export const getCookieIds = (cookies: Cookie[] | undefined) => {
  if (!cookies) return []
  return cookies.map(cookie => cookie.id)
}

/**
 * Whether the saved decision (the `cookieNameIsConsentGiven` cookie's value)
 * answers the banner this build shows. The value names every category, so a
 * decision saved while the list was different is no decision: the visitor
 * is asked again, and until they answer nothing reads their old choices.
 */
export const isConsentCurrent = (savedDecision: string | null | undefined, moduleOptions: Categories) =>
  savedDecision === getAllCookieIdsString(moduleOptions)

/**
 * A `~`-separated consent cookie as its list. A cookie holds what the browser
 * sends, which `useCookie` decodes as JSON where it can (`ncc_e=123` is a
 * number), so a value that is not text is no list at all.
 */
export const cookieList = (value: unknown) =>
  typeof value === 'string' ? value.split(COOKIE_ID_SEPARATOR) : undefined

/**
 * Whether a saved decision counts for the store as it is now: its marker is
 * current (`isConsentCurrent`) and the services recorded beside it (the
 * `cookieNameConsentServices` cookie) cover every optional service the store
 * lists (`optionalServiceNames`). A consent covers the services the banner
 * named when it was given, so a store that adds one asks again, a service
 * removed asks nobody, and a decision with no record of its services counts
 * only on a store that lists none. The app derives its state from it
 * (`plugin.ts`) and the server reads a signup's consent with it
 * (`server/utils/signupConsent.ts`): one rule on both sides.
 */
export const isDecisionEffective = (
  savedDecision: string | null | undefined,
  savedServices: unknown,
  storeServices: readonly string[],
  moduleOptions: Categories,
) => {
  if (!isConsentCurrent(savedDecision, moduleOptions)) return false
  const recorded = cookieList(savedServices) ?? []
  return storeServices.every(service => recorded.includes(service))
}
