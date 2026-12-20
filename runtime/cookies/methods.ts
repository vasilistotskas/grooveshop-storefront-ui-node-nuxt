import type { Cookie, ModuleOptions } from './types'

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
