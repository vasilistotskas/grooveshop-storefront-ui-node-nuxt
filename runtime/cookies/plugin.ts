import { isConsentCurrent } from './methods'
import { type Cookie, COOKIE_ID_SEPARATOR, type ConsentCookies, type State } from './types'
import type { Plugin } from '#app'
import moduleOptions from '#build/cookie-control-options'
import { optionalServiceNames } from '~~/shared/utils/optionalServices'

const sameIds = (a: readonly string[] | undefined, b: readonly string[] | undefined) =>
  a === undefined || b === undefined
    ? a === b
    : a.length === b.length && a.every((id, index) => id === b[index])

/**
 * A `~`-separated cookie as its list. A cookie holds what the browser sends,
 * which `useCookie` decodes as JSON where it can (`ncc_e=123` is a number), so
 * a value that is not text is no list at all.
 */
const listOf = (value: unknown) =>
  typeof value === 'string' ? value.split(COOKIE_ID_SEPARATOR) : undefined

/**
 * The visitor's consent decision as state, which every gate reads
 * (`useStorageConsent`, the pixel and tag setups, `attribution.client.ts`).
 *
 * The consent cookies are the one source of truth, in every tab and on the
 * server. `isConsentGiven`, `cookiesEnabledIds` and `cookiesEnabled` are
 * derived from their `useCookie` refs and cannot be assigned: the marker
 * `ncc_c`, the enabled ids `ncc_e` and the services `ncc_s`
 * (`moduleOptions.cookieNameConsentServices`). A decision taken or withdrawn in
 * another tab reaches this one through those refs, which Nuxt keeps in step
 * across tabs (`useCookie`: the CookieStore `change` event, or a
 * `BroadcastChannel` named `nuxt:cookies:<name>`), and every gate follows. A tab
 * restored from the back/forward cache missed every change made while it was
 * cached, so it reads the cookies again from the document (`pageshow`).
 *
 * Only the tab that asks writes them: `useCookieConsent().save()`, through the
 * refs held here (`consentCookies`). A change another tab made, a deletion
 * included, is applied to the refs and never written back.
 *
 * A decision counts only when the marker is current (`isConsentCurrent`: the
 * categories the banner shows) AND the services recorded beside it cover every
 * optional service the store lists now. A consent covers the services it was
 * given for, the ones the banner named: a store that adds one asks every
 * visitor who has not answered for it, a service removed asks nobody, and a
 * decision with no record of its services predates the record and counts for
 * nothing. Otherwise no category is enabled. One rule, applied at load and at
 * every change, whichever tab made it, on the server too: a tab whose store
 * lists one service more than the tab that answered never adopts that answer,
 * and never attests a service the visitor was not shown. The cookies themselves
 * stay until the visitor answers, so reloading before that asks again.
 *
 * The store's services come from the tenant config (`useState('tenant')`, set
 * by the `tenant` plugin, which this one depends on), never from Pinia, which a
 * plugin cannot rely on.
 *
 * Each cookie moves only what it names, and the marker is written last, so a
 * tab saving a decision never lets another see it half written.
 */
const plugin: Plugin<{ cookies: State }> = defineNuxtPlugin({
  name: 'cookie-control',
  dependsOn: ['tenant'],
  setup(nuxtApp) {
    // One shared ref per cookie for the app's lifetime (`useCookie` called in
    // the app's scope), created with the decision's expiry so that the write
    // `save()` makes uses it. Called again, inside the app's context, it returns
    // the same ref after re-reading the document's cookie (`pageshow`).
    const readCookies = (): ConsentCookies => {
      const options = {
        ...moduleOptions.cookieOptions,
        expires: () => new Date(Date.now() + moduleOptions.cookieExpiryOffsetMs),
      }
      return {
        consent: useCookie(moduleOptions.cookieNameIsConsentGiven, options),
        enabledIds: useCookie(moduleOptions.cookieNameCookiesEnabledIds, options),
        services: useCookie(moduleOptions.cookieNameConsentServices, options),
      }
    }
    const consentCookies = readCookies()
    const tenant = useState<TenantConfig | null>('tenant')

    const optionalServices = computed(() => optionalServiceNames(tenant.value))
    const isDecided = computed(() => {
      if (!isConsentCurrent(consentCookies.consent.value, moduleOptions)) return false
      const recorded = listOf(consentCookies.services.value) ?? []
      return optionalServices.value.every(service => recorded.includes(service))
    })

    const isConsentGiven = computed(() => isDecided.value)
    // The same list while the cookie's content is unchanged, so a change to
    // another cookie wakes no gate.
    const cookiesEnabledIds = computed<string[] | undefined>((previous) => {
      if (!isDecided.value) return undefined
      const ids = listOf(consentCookies.enabledIds.value)
      return sameIds(previous, ids) ? previous : ids
    })
    const cookiesEnabled = computed<Cookie[] | undefined>(() => {
      const ids = cookiesEnabledIds.value
      if (ids === undefined) return undefined
      return [
        ...moduleOptions.cookies.necessary.filter((cookieNecessary: Cookie) =>
          ids.includes(cookieNecessary.id),
        ),
        ...moduleOptions.cookies.optional.filter((cookieOptional: Cookie) =>
          ids.includes(cookieOptional.id),
        ),
      ]
    })
    const isModalActive = ref(false)

    if (import.meta.client) {
      useEventListener(window, 'pageshow', (event: PageTransitionEvent) => {
        if (event.persisted) nuxtApp.runWithContext(readCookies)
      })
    }

    const state: State = {
      consentCookies,
      isConsentGiven,
      cookiesEnabled,
      cookiesEnabledIds,
      isModalActive,
      moduleOptions,
    }

    return {
      provide: {
        cookies: state,
      },
    }
  },
})

export default plugin
