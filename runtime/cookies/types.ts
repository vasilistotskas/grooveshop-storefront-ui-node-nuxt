import type { Ref } from 'vue'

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

export interface State {
  cookiesEnabled: Ref<Cookie[] | undefined>
  cookiesEnabledIds: Ref<string[] | undefined>
  isConsentGiven: Ref<boolean | undefined>
  isModalActive: Ref<boolean>
  moduleOptions: ModuleOptions
}
