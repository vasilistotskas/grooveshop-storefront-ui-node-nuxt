/**
 * The consent state is derived from the consent cookies
 * (`runtime/cookies/plugin.ts`): a decision changed in another tab of the
 * store, or while this tab sat in the back/forward cache, reaches the gates
 * here, and only a local decision (`useCookieConsent().save()`) writes them.
 *
 * It drives the app's REAL consent state, configured by `cookieControl` in
 * nuxt.config.ts. The test environment has `cookieStore` (happy-dom), so Nuxt's
 * `useCookie` listens to the CookieStore `change` event rather than a
 * `BroadcastChannel`: `cookieStore.set` / `delete` is what another tab's write
 * does to this tab. happy-dom raises no such event for a `document.cookie`
 * write, which is what a cached page's missed change looks like.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import type { EffectScope } from 'vue'
import { flushPromises } from '@vue/test-utils'
import type { Window as HappyDOMWindow } from 'happy-dom'
import { getAllCookieIdsString } from '#cookie-control/methods'
import { COOKIE_ID_SEPARATOR } from '#cookie-control/types'
import cookiePlugin from '~~/runtime/cookies/plugin'
import { setTenant } from '~~/test/helpers/tenant'

const state = () => useCookieControl()
let CONSENT: string
let IDS: string
let SERVICES: string
let DECISION: string
const GRANTED_ALL = ['n', 'functionality_storage', 'ad_storage', 'analytics_storage']
const NO_SERVICES = { gaTrackingId: '', googleAdsConversionId: '', metaPixelId: '', tiktokPixelId: '', openaiPixelId: '', clarityProjectId: '' }
/** The services this store lists: Google Analytics and Microsoft Clarity. */
const STORE_SERVICES = 'Google Analytics~Microsoft Clarity'

/** What another tab's `useCookie` write does to this tab: the browser reports the cookie as stored (encoded). */
const otherTabSets = (name: string, value: string) => cookieStore.set({ name, value: encodeURIComponent(value), path: '/' })
const otherTabDeletes = (name: string) => cookieStore.delete({ name, path: '/' })
const stored = async (name: string) => (await cookieStore.get(name))?.value ?? null

/** Another tab answers the banner, writing the cookies in the order `save()` does. */
const otherTabAnswers = async (ids: readonly string[], services = STORE_SERVICES) => {
  await otherTabSets(IDS, ids.join(COOKIE_ID_SEPARATOR))
  await otherTabSets(SERVICES, services)
  await otherTabSets(CONSENT, DECISION)
}

const grantedInAnotherTab = async (ids: readonly string[]) => {
  await otherTabAnswers(ids)
  await vi.waitFor(() => {
    const { cookiesEnabledIds, isConsentGiven } = state()
    if (!isConsentGiven.value || cookiesEnabledIds.value?.join(COOKIE_ID_SEPARATOR) !== ids.join(COOKIE_ID_SEPARATOR)) {
      throw new Error(`the decision of the other tab never arrived: ${isConsentGiven.value} ${cookiesEnabledIds.value}`)
    }
  })
}

/** The `name=value` of each `document.cookie` write the spy saw, in order. */
const written = (setter: { mock: { calls: unknown[][] } }) => setter.mock.calls.map(([cookie]) => String(cookie).split(';')[0])

let scope: EffectScope

beforeEach(() => {
  const { moduleOptions } = state()
  CONSENT = moduleOptions.cookieNameIsConsentGiven
  IDS = moduleOptions.cookieNameCookiesEnabledIds
  SERVICES = moduleOptions.cookieNameConsentServices
  DECISION = getAllCookieIdsString(moduleOptions)
  setTenant({ ...NO_SERVICES, gaTrackingId: 'G-1', clarityProjectId: 'c' })
  scope = effectScope()
})

afterEach(async () => {
  scope.stop()
  vi.restoreAllMocks()
  vi.useRealTimers()
  for (const name of [CONSENT, IDS, SERVICES]) await otherTabDeletes(name)
  await vi.waitFor(() => {
    const { consentCookies } = state()
    for (const cookie of [consentCookies.consent, consentCookies.enabledIds, consentCookies.services]) {
      if (cookie.value !== null && cookie.value !== undefined) throw new Error('the removal never arrived')
    }
  })
})

describe('a decision changed in another tab', () => {
  it('closes the advertising gate and drops the id when it is withdrawn', async () => {
    await grantedInAnotherTab(GRANTED_ALL)
    const adStorage = scope.run(() => useConsentGranted('ad_storage'))!
    expect(adStorage.value).toBe(true)

    await otherTabSets(IDS, ['n', 'functionality_storage', 'analytics_storage'].join(COOKIE_ID_SEPARATOR))

    await vi.waitFor(() => expect(state().cookiesEnabledIds.value).toEqual(['n', 'functionality_storage', 'analytics_storage']))
    expect(adStorage.value).toBe(false)
    expect(state().cookiesEnabled.value!.map(cookie => cookie.id)).toEqual(['n', 'functionality_storage', 'analytics_storage'])
    expect(scope.run(() => useConsentGranted('analytics_storage'))!.value).toBe(true)
  })

  it('opens a gate for a visitor who answers in another tab', async () => {
    const adStorage = scope.run(() => useConsentGranted('ad_storage'))!
    expect(adStorage.value).toBe(false)

    await grantedInAnotherTab(GRANTED_ALL)

    expect(adStorage.value).toBe(true)
    expect(state().cookiesEnabled.value!.map(cookie => cookie.id)).toEqual(GRANTED_ALL)
  })

  it.each([
    ['removes the consent cookie', () => otherTabDeletes(CONSENT)],
    ['takes the "not decided" marker back', () => otherTabSets(CONSENT, '0')],
    ['saves a decision for another banner', () => otherTabSets(CONSENT, `${DECISION}security_storage`)],
    ['removes the record of the services', () => otherTabDeletes(SERVICES)],
  ])('treats consent as withdrawn, with no category enabled, when it %s', async (_name, change) => {
    await grantedInAnotherTab(GRANTED_ALL)
    const adStorage = scope.run(() => useConsentGranted('ad_storage'))!
    expect(adStorage.value).toBe(true)

    await change()

    await vi.waitFor(() => expect(state().isConsentGiven.value).toBe(false))
    expect(adStorage.value).toBe(false)
    // No decision, so no category: the ids cookie's content is not read.
    expect(state().cookiesEnabledIds.value).toBeUndefined()
    expect(state().cookiesEnabled.value).toBeUndefined()
  })

  it('leaves the ids undefined when another tab removes the ids cookie', async () => {
    await grantedInAnotherTab(GRANTED_ALL)

    await otherTabDeletes(IDS)

    await vi.waitFor(() => expect(state().cookiesEnabledIds.value).toBeUndefined())
    expect(state().cookiesEnabled.value).toBeUndefined()
    expect(state().isConsentGiven.value).toBe(true)
  })
})

describe('an imported change is never written back', () => {
  // Finding 1 and 2 of #728: a tab applying what another tab wrote must not
  // answer with a write of its own, whatever state it is in.
  it('leaves the cookies exactly as another tab wrote them when this tab is in renewal', async () => {
    // An old decision that does not cover Microsoft Clarity: this tab asks again.
    await otherTabSets(IDS, 'n~functionality_storage')
    await otherTabSets(SERVICES, 'Google Analytics')
    await otherTabSets(CONSENT, DECISION)
    await vi.waitFor(() => expect(state().consentCookies.services.value).toBe('Google Analytics'))
    expect(state().isConsentGiven.value).toBe(false)
    scope.run(useCookieConsentSync)
    await flushPromises()
    const setter = vi.spyOn(document, 'cookie', 'set')

    // Another tab, whose store lists no service this one does not, answers again.
    await otherTabSets(IDS, GRANTED_ALL.join(COOKIE_ID_SEPARATOR))
    await otherTabSets(CONSENT, DECISION)
    await flushPromises()

    expect(setter).not.toHaveBeenCalled()
    expect(await stored(IDS)).toBe(encodeURIComponent(GRANTED_ALL.join(COOKIE_ID_SEPARATOR)))
    expect(await stored(SERVICES)).toBe(encodeURIComponent('Google Analytics'))
    expect(await stored(CONSENT)).toBe(DECISION)
    expect(state().isConsentGiven.value).toBe(false)
    expect(state().cookiesEnabledIds.value).toBeUndefined()
  })

  it.each([
    ['the enabled ids', () => IDS],
    ['the consent marker', () => CONSENT],
  ])('recreates neither cookie when another tab deletes %s', async (_name, name) => {
    await grantedInAnotherTab(GRANTED_ALL)
    scope.run(useCookieConsentSync)
    await flushPromises()
    const setter = vi.spyOn(document, 'cookie', 'set')

    await otherTabDeletes(name())
    await flushPromises()

    expect(setter).not.toHaveBeenCalled()
    expect(await stored(name())).toBeNull()
    expect(document.cookie).not.toContain(`${name()}=`)
  })

  it('never attests a service the visitor was not shown', async () => {
    scope.run(useCookieConsentSync)
    await flushPromises()
    const setter = vi.spyOn(document, 'cookie', 'set')

    // An older tab, whose store lists Google Analytics alone, takes the answer.
    await otherTabAnswers(GRANTED_ALL, 'Google Analytics')
    await flushPromises()

    expect(state().isConsentGiven.value).toBe(false)
    expect(state().cookiesEnabledIds.value).toBeUndefined()
    expect(state().cookiesEnabled.value).toBeUndefined()
    expect(scope.run(() => useConsentGranted('analytics_storage'))!.value).toBe(false)
    expect(scope.run(() => useConsentGranted('ad_storage'))!.value).toBe(false)
    expect(setter).not.toHaveBeenCalled()
    expect(await stored(SERVICES)).toBe(encodeURIComponent('Google Analytics'))
  })
})

describe('a consent that is no longer effective in a running tab', () => {
  // Finding 4 of #728: the page keeps what the withdrawn consent had let run
  // until it loads again, which setupConsentWithdrawal does.
  it('reloads the page once when the consent marker disappears', async () => {
    await grantedInAnotherTab(GRANTED_ALL)
    const reload = vi.fn()
    vi.stubGlobal('location', { pathname: '/', search: '', reload })
    scope.run(() => setupConsentWithdrawal())

    await otherTabDeletes(CONSENT)

    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1))
    await flushPromises()
    expect(reload).toHaveBeenCalledTimes(1)
  })
})

describe('this tab writing a decision', () => {
  it('writes the enabled ids, the services, then the marker, each with the decision\'s expiry', async () => {
    const BASE = new Date('2026-12-20T10:00:00Z').getTime()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(BASE)
    scope.run(useCookieConsentSync)
    await flushPromises()
    const setter = vi.spyOn(document, 'cookie', 'set')

    scope.run(() => useCookieConsent().save(['analytics_storage']))
    await flushPromises()

    const expires = `Expires=${new Date(BASE + state().moduleOptions.cookieExpiryOffsetMs).toUTCString()}`
    expect(setter.mock.calls.map(([cookie]) => String(cookie).split('; ').filter(part => part.startsWith('Expires=')))).toEqual([[expires], [expires], [expires]])
    expect(written(setter)).toEqual([
      `${IDS}=n~functionality_storage~analytics_storage`,
      `${SERVICES}=Google%20Analytics~Microsoft%20Clarity`,
      `${CONSENT}=${DECISION}`,
    ])
    expect(state().isConsentGiven.value).toBe(true)
    expect(state().cookiesEnabledIds.value).toEqual(['n', 'functionality_storage', 'analytics_storage'])
  })

  it('writes each cookie once, and neither its echo nor an incoming change writes back', async () => {
    scope.run(useCookieConsentSync)
    await flushPromises()
    const setter = vi.spyOn(document, 'cookie', 'set')

    scope.run(() => useCookieConsent().acceptAll())
    await flushPromises()

    const ids = ['n', 'functionality_storage', 'ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage', 'personalization_storage']
    expect(written(setter)).toEqual([
      `${IDS}=${ids.join(COOKIE_ID_SEPARATOR)}`,
      `${SERVICES}=Google%20Analytics~Microsoft%20Clarity`,
      `${CONSENT}=${DECISION}`,
    ])
    // The state follows the write at once: it is derived from the same refs.
    expect(state().isConsentGiven.value).toBe(true)
    expect(state().cookiesEnabledIds.value).toEqual(ids)

    // The browser tells this tab about its own write, as change events.
    await otherTabSets(IDS, ids.join(COOKIE_ID_SEPARATOR))
    await flushPromises()
    expect(state().isConsentGiven.value).toBe(true)
    await otherTabSets(SERVICES, STORE_SERVICES)
    await otherTabSets(CONSENT, DECISION)
    await flushPromises()
    expect(setter).toHaveBeenCalledTimes(3)
    expect(state().cookiesEnabledIds.value).toEqual(ids)
    expect(state().isConsentGiven.value).toBe(true)

    // And a change another tab makes is applied without this tab writing it again.
    await otherTabSets(IDS, 'n~functionality_storage')
    await vi.waitFor(() => expect(state().cookiesEnabledIds.value).toEqual(['n', 'functionality_storage']))
    await flushPromises()
    expect(setter).toHaveBeenCalledTimes(3)
  })

  it('records an empty list when the store lists no service', async () => {
    setTenant(NO_SERVICES)
    const setter = vi.spyOn(document, 'cookie', 'set')

    scope.run(() => useCookieConsent().necessaryOnly())
    await flushPromises()

    expect(written(setter)).toEqual([
      `${IDS}=n~functionality_storage`,
      `${SERVICES}=`,
      `${CONSENT}=${DECISION}`,
    ])
    expect(state().isConsentGiven.value).toBe(true)
  })
})

describe('a decision read when the page loads', () => {
  // A page that loads reads the cookies in the document. This runs the plugin
  // once more in a scope of its own, where `useCookie` reads the document
  // afresh (outside the app's scope it shares no ref).
  const load = (cookies: Record<string, string | undefined>) => {
    for (const [name, value] of Object.entries(cookies)) {
      document.cookie = value === undefined
        ? `${name}=; path=/; max-age=0`
        : `${name}=${encodeURIComponent(value)}; path=/`
    }
    const nuxtApp = useNuxtApp()
    const provided = scope.run(() => nuxtApp.runWithContext(() => cookiePlugin(nuxtApp)))
    return (provided as unknown as { provide: { cookies: ReturnType<typeof state> } }).provide.cookies
  }
  const GRANTED = () => ({ [CONSENT]: DECISION, [IDS]: GRANTED_ALL.join(COOKIE_ID_SEPARATOR) })

  it('counts a decision that covers every service the store lists', () => {
    const loaded = load({ ...GRANTED(), [SERVICES]: STORE_SERVICES })

    expect(loaded.isConsentGiven.value).toBe(true)
    expect(loaded.cookiesEnabledIds.value).toEqual(GRANTED_ALL)
  })

  it('counts a decision made when the store listed more services', () => {
    const loaded = load({ ...GRANTED(), [SERVICES]: `${STORE_SERVICES}~Meta` })

    expect(loaded.isConsentGiven.value).toBe(true)
  })

  it.each([
    ['covers fewer services than the store lists now', 'Google Analytics'],
    ['has no record of its services', undefined],
  ])('asks again for a decision that %s, and enables no category', (_name, services) => {
    const loaded = load({ ...GRANTED(), [SERVICES]: services })

    expect(loaded.isConsentGiven.value).toBe(false)
    expect(loaded.cookiesEnabledIds.value).toBeUndefined()
    expect(loaded.cookiesEnabled.value).toBeUndefined()
  })

  it('asks nobody a question the store does not have', () => {
    setTenant(NO_SERVICES)

    const loaded = load({ ...GRANTED(), [SERVICES]: undefined })

    expect(loaded.isConsentGiven.value).toBe(true)
  })

  it('asks again when the store adds a service while the page is open', async () => {
    const loaded = load({ ...GRANTED(), [SERVICES]: 'Google Analytics' })
    expect(loaded.isConsentGiven.value).toBe(false)

    setTenant({ ...NO_SERVICES, gaTrackingId: 'G-1' })
    expect(loaded.isConsentGiven.value).toBe(true)

    setTenant({ ...NO_SERVICES, gaTrackingId: 'G-1', metaPixelId: '1' })
    expect(loaded.isConsentGiven.value).toBe(false)
  })
})

describe('a tab restored from the back/forward cache', () => {
  const happyDOM = (window as unknown as { happyDOM: HappyDOMWindow['happyDOM'] }).happyDOM
  const originalUrl = location.href

  // The consent cookies are `secure`, which `useCookie` reads back from the
  // document on an https address only.
  beforeEach(() => happyDOM.setURL('https://localhost:3000/'))
  afterEach(() => happyDOM.setURL(originalUrl))

  const pageshow = (persisted: boolean) => {
    const event = new Event('pageshow')
    Object.defineProperty(event, 'persisted', { value: persisted })
    window.dispatchEvent(event)
  }

  it('reads the cookies again only when the page comes from the cache', async () => {
    await grantedInAnotherTab(GRANTED_ALL)
    // A change made while this tab was cached: no event reached it.
    document.cookie = `${IDS}=n~functionality_storage; path=/`

    pageshow(false)
    await flushPromises()
    expect(state().cookiesEnabledIds.value).toEqual(GRANTED_ALL)

    pageshow(true)
    await vi.waitFor(() => expect(state().cookiesEnabledIds.value).toEqual(['n', 'functionality_storage']))
    expect(state().cookiesEnabled.value!.map(cookie => cookie.id)).toEqual(['n', 'functionality_storage'])
  })

  it('applies a consent cookie that was removed while it was cached', async () => {
    await grantedInAnotherTab(GRANTED_ALL)
    document.cookie = `${CONSENT}=; path=/; max-age=0`

    pageshow(true)

    await vi.waitFor(() => expect(state().isConsentGiven.value).toBe(false))
    expect(state().cookiesEnabledIds.value).toBeUndefined()
  })
})
