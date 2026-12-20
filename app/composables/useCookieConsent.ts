import { COOKIE_ID_SEPARATOR } from '#cookie-control/types'
import { getAllCookieIdsString, getCookieIds } from '#cookie-control/methods'

/**
 * The visitor's cookie decision, for the banner and preferences every
 * design shows (`Chrome/CookieConsent.vue`, `Cookie/Preferences.vue`).
 *
 * The state is the cookie-control plugin's (`useCookieControl`), derived from
 * the consent cookies, and the categories are `cookieControl` in
 * nuxt.config.ts. `save` is the one writer of those cookies: the state, here
 * and in the store's other open tabs, follows from them. When a save resolves
 * the banner (no decision counted before it), it also posts the
 * `consent_decision` event once from this tab.
 */
export function useCookieConsent() {
  const { consentCookies, isConsentGiven, moduleOptions } = useCookieControl()
  const tenant = useTenant()

  /**
   * Decide: the necessary categories, plus the optional ones named. The
   * cookies are written in this order, each with the decision's expiry
   * (`cookieExpiryOffsetMs`, which the plugin's refs carry): the enabled ids,
   * the services this page's store lists now (the answering tab attests what
   * its banner named), and the marker last, so that no tab sees a decision
   * before everything it needs is there.
   */
  function save(optionalIds: readonly string[]) {
    const wasDecided = isConsentGiven.value
    const optionalEnabled = moduleOptions.cookies.optional.filter(cookie => optionalIds.includes(cookie.id))
    const enabled = [
      ...moduleOptions.cookies.necessary,
      ...optionalEnabled,
    ]
    const enabledIds = getCookieIds(enabled)
    consentCookies.enabledIds.value = enabledIds.join(COOKIE_ID_SEPARATOR)
    consentCookies.services.value = optionalServiceNames(tenant.value).join(COOKIE_ID_SEPARATOR)
    consentCookies.consent.value = getAllCookieIdsString(moduleOptions)

    if (!wasDecided) {
      const decision = optionalEnabled.length === 0
        ? 'decline_all'
        : optionalEnabled.length === moduleOptions.cookies.optional.length
          ? 'accept_all'
          : 'accept_partial'
      void postCookieConsentEvent({
        event: 'consent_decision',
        decision,
        enabledIds,
      })
    }
  }

  return {
    acceptAll: () => save(getCookieIds(moduleOptions.cookies.optional)),
    necessaryOnly: () => save([]),
    save,
  }
}

const removeCookie = (name: string) => (useCookie(name).value = undefined)

/**
 * Keeps the page in step with the decision: the scripts and cookies each
 * category governs. It injects the `src` scripts of the enabled categories and
 * removes the scripts and `targetCookieIds` of the optional ones that are not
 * enabled. It writes none of the consent cookies (`useCookieConsent().save()`
 * is the one writer): the decision is derived from them
 * (`runtime/cookies/plugin.ts`). Run it once, from the component that hosts the
 * banner.
 */
export function useCookieConsentSync() {
  const { cookiesEnabled, moduleOptions } = useCookieControl()

  watch(cookiesEnabled, (current) => {
    if (!import.meta.client) return
    const enabled = current ?? []

    for (const src of enabled.flatMap(cookie => cookie.src ?? [])) {
      if (document.head.querySelector(`script[src="${src}"]`)) continue
      const script = document.createElement('script')
      script.src = src
      document.head.appendChild(script)
    }

    for (const cookie of moduleOptions.cookies.optional.filter(optional => !enabled.includes(optional))) {
      for (const id of cookie.targetCookieIds ?? []) removeCookie(id)
      for (const src of [cookie.src ?? []].flat()) {
        document.head.querySelectorAll(`script[src="${src}"]`).forEach(script => script.remove())
      }
    }
  }, { deep: true, immediate: true })
}
