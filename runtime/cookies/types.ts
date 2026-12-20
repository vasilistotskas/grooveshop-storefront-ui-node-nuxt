import type { ComputedRef, Ref } from 'vue'

import type { CookieOptions } from 'nuxt/app'

export const COOKIE_ID_SEPARATOR = '~'

export interface Cookie {
  description?: string
  id: string
  name: string
  src?: string | string[]
  targetCookieIds?: string[]
}

export interface ModuleOptions {
  cookieExpiryOffsetMs: number
  cookieNameCookiesEnabledIds: string
  cookieNameConsentServices: string
  cookieNameIsConsentGiven: string
  cookies: {
    necessary: Cookie[]
    optional: Cookie[]
  }
  cookieOptions: (CookieOptions & { readonly?: false | undefined }) | undefined
}

export const DEFAULTS: Required<ModuleOptions> = {
  cookies: {
    necessary: [],
    optional: [],
  },
  cookieExpiryOffsetMs: 1000 * 60 * 60 * 24 * 365, // one year
  cookieNameIsConsentGiven: 'ncc_c',
  cookieNameCookiesEnabledIds: 'ncc_e',
  cookieNameConsentServices: 'ncc_s',
  cookieOptions: {
    path: '/',
    readonly: false,
    sameSite: 'strict',
  },
}

/**
 * The three cookies that make a decision, as the shared refs Nuxt keeps in
 * step across tabs. The plugin derives the state from them; the one writer,
 * `useCookieConsent().save()`, assigns them. Nothing else does: an imported
 * change must reach the refs and nothing more.
 */
export interface ConsentCookies {
  /** `cookieNameIsConsentGiven`: the marker, written last. */
  consent: Ref<string | null | undefined>
  /** `cookieNameCookiesEnabledIds`: the enabled categories, `~`-separated. */
  enabledIds: Ref<string | null | undefined>
  /** `cookieNameConsentServices`: the services the banner named, `~`-separated. */
  services: Ref<string | null | undefined>
}

/**
 * What the cookies say, as the gates read it. All three are derived, so they
 * are read-only: `isConsentGiven` is true only for a decision that is current
 * and covers every service the store lists now, and `cookiesEnabledIds` and
 * `cookiesEnabled` are `undefined` otherwise.
 */
export interface State {
  consentCookies: ConsentCookies
  cookiesEnabled: ComputedRef<Cookie[] | undefined>
  cookiesEnabledIds: ComputedRef<string[] | undefined>
  isConsentGiven: ComputedRef<boolean>
  isModalActive: Ref<boolean>
  moduleOptions: ModuleOptions
}
