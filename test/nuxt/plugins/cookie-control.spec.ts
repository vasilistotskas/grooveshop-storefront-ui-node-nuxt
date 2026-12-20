/**
 * The consent state follows the consent cookies (`runtime/cookies/plugin.ts`):
 * a decision changed in another tab of the store, or while this tab sat in the
 * back/forward cache, reaches the gates here.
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

const state = () => useCookieControl()
let CONSENT: string
let IDS: string
let DECISION: string
const GRANTED_ALL = ['n', 'functionality_storage', 'ad_storage', 'analytics_storage']

/** What another tab's `useCookie` write does to this tab. */
const otherTabSets = (name: string, value: string) => cookieStore.set({ name, value, path: '/' })
const otherTabDeletes = (name: string) => cookieStore.delete({ name, path: '/' })

const grantedInAnotherTab = async (ids: string[]) => {
  await otherTabSets(CONSENT, DECISION)
  await otherTabSets(IDS, ids.join(COOKIE_ID_SEPARATOR))
  await vi.waitFor(() => {
    const { cookiesEnabledIds, isConsentGiven } = state()
    if (!isConsentGiven.value || cookiesEnabledIds.value?.join(COOKIE_ID_SEPARATOR) !== ids.join(COOKIE_ID_SEPARATOR)) {
      throw new Error(`the decision of the other tab never arrived: ${isConsentGiven.value} ${cookiesEnabledIds.value}`)
    }
  })
}

let scope: EffectScope

beforeEach(() => {
  const { moduleOptions } = state()
  CONSENT = moduleOptions.cookieNameIsConsentGiven
  IDS = moduleOptions.cookieNameCookiesEnabledIds
  DECISION = getAllCookieIdsString(moduleOptions)
  scope = effectScope()
})

afterEach(async () => {
  scope.stop()
  vi.restoreAllMocks()
  await otherTabDeletes(CONSENT)
  await otherTabDeletes(IDS)
  await vi.waitFor(() => {
    if (state().isConsentGiven.value) throw new Error('the withdrawal never arrived')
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
  ])('treats consent as withdrawn when it %s', async (_name, change) => {
    await grantedInAnotherTab(GRANTED_ALL)
    const adStorage = scope.run(() => useConsentGranted('ad_storage'))!
    expect(adStorage.value).toBe(true)

    await change()

    await vi.waitFor(() => expect(state().isConsentGiven.value).toBe(false))
    expect(adStorage.value).toBe(false)
    // The ids are the other cookie's: only the decision flag moved.
    expect(state().cookiesEnabledIds.value).toEqual(GRANTED_ALL)
  })

  it('leaves the ids undefined when another tab removes the ids cookie', async () => {
    await grantedInAnotherTab(GRANTED_ALL)

    await otherTabDeletes(IDS)

    await vi.waitFor(() => expect(state().cookiesEnabledIds.value).toBeUndefined())
    expect(state().cookiesEnabled.value).toBeUndefined()
  })
})

describe('this tab writing a decision', () => {
  const written = (setter: { mock: { calls: unknown[][] } }) => setter.mock.calls.map(([cookie]) => String(cookie).split(';')[0])

  it('writes each cookie once, and neither its echo nor an incoming change writes back', async () => {
    scope.run(useCookieConsentSync)
    await flushPromises()
    const setter = vi.spyOn(document, 'cookie', 'set')

    scope.run(() => useCookieConsent().acceptAll())
    await flushPromises()

    const ids = ['n', 'functionality_storage', 'ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage', 'personalization_storage']
    const idsCookie = `${IDS}=${ids.join(COOKIE_ID_SEPARATOR)}`
    expect(written(setter).toSorted()).toEqual([`${CONSENT}=${DECISION}`, idsCookie].toSorted())

    // The browser tells this tab about its own write, as a change event.
    // The ids cookie's arrives first: the consent cookie's echo is still to come.
    await otherTabSets(IDS, ids.join(COOKIE_ID_SEPARATOR))
    await flushPromises()
    expect(state().isConsentGiven.value).toBe(true)
    await otherTabSets(CONSENT, DECISION)
    await flushPromises()
    expect(setter).toHaveBeenCalledTimes(2)
    expect(state().cookiesEnabledIds.value).toEqual(ids)
    expect(state().isConsentGiven.value).toBe(true)

    // And a change another tab makes is applied without this tab writing it again.
    await otherTabSets(IDS, 'n~functionality_storage')
    await vi.waitFor(() => expect(state().cookiesEnabledIds.value).toEqual(['n', 'functionality_storage']))
    await flushPromises()
    expect(setter).toHaveBeenCalledTimes(2)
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
  })
})
