import { isConsentCurrent } from './methods'
import { type Cookie, COOKIE_ID_SEPARATOR, type State } from './types'
import type { Plugin } from '#app'
import moduleOptions from '#build/cookie-control-options'

const sameIds = (a: readonly string[] | undefined, b: readonly string[] | undefined) =>
  a === undefined || b === undefined
    ? a === b
    : a.length === b.length && a.every((id, index) => id === b[index])

/**
 * The visitor's consent decision as state, which every gate reads
 * (`useStorageConsent`, the pixel and tag setups, `attribution.client.ts`).
 *
 * The state follows the two consent cookies, not just the page load: a
 * decision taken or withdrawn in another tab of the store reaches this one
 * through the cookie refs Nuxt keeps in step across tabs (`useCookie`: the
 * CookieStore `change` event, or a `BroadcastChannel` named
 * `nuxt:cookies:<name>`), and this tab's gates follow. A tab restored from
 * the back/forward cache missed every change made while it was cached, so
 * it reads the cookies again from the document (`pageshow`). The tab's own
 * decisions go the other way (the state is written first, then
 * `useCookieConsentSync` writes the cookies): they derive the state already
 * held and change nothing, and an incoming change is never written back.
 *
 * Each cookie moves only the state it names, so a tab saving a decision
 * (the enabled ids cookie reaches its echo before the consent cookie) never
 * sees a half-written decision.
 */
const plugin: Plugin<{ cookies: State }> = defineNuxtPlugin((nuxtApp) => {
  // Called again, inside the app's context, `useCookie` returns the same ref
  // after re-reading the document's cookie (`useAppCookie`'s `shared.sync()`).
  const readCookies = () => ({
    consent: useCookie(moduleOptions.cookieNameIsConsentGiven, moduleOptions.cookieOptions),
    enabledIds: useCookie(moduleOptions.cookieNameCookiesEnabledIds, moduleOptions.cookieOptions),
  })
  const { consent: cookieIsConsentGiven, enabledIds: cookieCookiesEnabledIds } = readCookies()

  const consentFromCookie = () => isConsentCurrent(cookieIsConsentGiven.value, moduleOptions)
  const idsFromCookie = () => cookieCookiesEnabledIds.value?.split(COOKIE_ID_SEPARATOR)
  const cookiesFromIds = (ids: readonly string[] | undefined): Cookie[] | undefined =>
    ids === undefined
      ? undefined
      : [
          ...moduleOptions.cookies.necessary.filter((cookieNecessary: Cookie) =>
            ids.includes(cookieNecessary.id),
          ),
          ...moduleOptions.cookies.optional.filter((cookieOptional: Cookie) =>
            ids.includes(cookieOptional.id),
          ),
        ]

  const isConsentGiven = ref<boolean | undefined>(consentFromCookie())
  const cookiesEnabledIds = ref<string[] | undefined>(idsFromCookie())
  const cookiesEnabled = ref<Cookie[] | undefined>(cookiesFromIds(cookiesEnabledIds.value))
  const isModalActive = ref<boolean>()

  if (import.meta.client) {
    watch(() => cookieIsConsentGiven.value, () => {
      const given = consentFromCookie()
      if (given !== isConsentGiven.value) isConsentGiven.value = given
    })
    watch(() => cookieCookiesEnabledIds.value, () => {
      const ids = idsFromCookie()
      if (sameIds(ids, cookiesEnabledIds.value)) return
      cookiesEnabledIds.value = ids
      cookiesEnabled.value = cookiesFromIds(ids)
    })
    useEventListener(window, 'pageshow', (event: PageTransitionEvent) => {
      if (event.persisted) nuxtApp.runWithContext(readCookies)
    })
  }

  const state = {
    isConsentGiven,
    cookiesEnabled,
    cookiesEnabledIds,
    isModalActive,
    moduleOptions,
  } as State

  return {
    provide: {
      cookies: state,
    },
  }
})

export default plugin
