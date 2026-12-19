import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { COOKIE_ID_SEPARATOR } from '#cookie-control/types'
import CookieConsent from '~/components/Chrome/CookieConsent.vue'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The platform's cookie banner. It drives the app's REAL consent state
 * (`useCookieControl()` is the cookie plugin's `$cookies`), configured
 * by `cookieControl` in nuxt.config.ts: two necessary categories and six
 * optional ones. That state is app-wide, so it is reset around every
 * test, and the two consent cookies are expired again afterwards.
 */
const NECESSARY = ['n', 'functionality_storage']
const OPTIONAL = ['ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage', 'personalization_storage', 'security_storage']

const state = () => useCookieControl()

function resetConsent() {
  const { isConsentGiven, cookiesEnabled, cookiesEnabledIds, isModalActive, moduleOptions } = state()
  isConsentGiven.value = false
  cookiesEnabled.value = []
  cookiesEnabledIds.value = []
  isModalActive.value = false
  for (const name of [moduleOptions.cookieNameIsConsentGiven, moduleOptions.cookieNameCookiesEnabledIds])
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`
}

/** `<LazyCookiePreferences>` compiles to a direct async import no stub key matches, so its module is mocked. */
vi.mock('~/components/Cookie/Preferences.vue', () => ({ default: { template: '<div data-test="preferences" />' } }))

const mountBanner = () => mountSuspended(CookieConsent, { route: false })

const own = (wrapper: VueWrapper, key: string, params: Record<string, unknown> = {}) =>
  (wrapper.vm as unknown as { t: (k: string, p: Record<string, unknown>) => string }).t(key, params)

const button = (wrapper: VueWrapper, key: string) =>
  wrapper.findAll('button').find(b => b.text() === own(wrapper, key))

/** The value the browser holds for `name`, as the plugin reads it back on the next visit. */
const cookie = (name: string) =>
  document.cookie.split('; ').find(pair => pair.startsWith(`${name}=`))?.slice(name.length + 1)

describe('Chrome/CookieConsent', () => {
  beforeEach(() => {
    resetConsent()
    setTenant({ gaTrackingId: '', googleAdsConversionId: '', metaPixelId: '123', tiktokPixelId: '', openaiPixelId: '' })
  })
  afterEach(resetConsent)

  it('asks a visitor who has not decided yet, with both answers, the disclosure and a way into the choices', async () => {
    const wrapper = await mountBanner()

    expect(wrapper.find('section h2').text()).toBe(own(wrapper, 'title'))
    expect(['reject', 'accept', 'settings', 'providers'].map(key => button(wrapper, key)?.exists())).toEqual([true, true, true, true])
  })

  it('says in the first layer what necessary cookies do and every purpose Accept grants: third-party statistics and advertising cookies, and remembering the products viewed and the searches', async () => {
    const wrapper = await mountBanner()

    expect(wrapper.find('section > div p').text()).toBe('Τα απαραίτητα cookies κρατούν το κατάστημα σε λειτουργία. Αν συμφωνείς, προσθέτουμε εξατομίκευση και cookies τρίτων για στατιστικά και διαφημίσεις.')
  })

  // The disclosure is a real button, closed until it is pressed, and
  // everything the banner used to say in one block is behind it.
  it('keeps the providers, the transfer outside the EU, the withdrawal line and the policy behind a disclosure button', async () => {
    setTenant({ gaTrackingId: 'G-1', googleAdsConversionId: '', metaPixelId: '123', tiktokPixelId: '', openaiPixelId: '' })
    const wrapper = await mountBanner()
    const toggle = button(wrapper, 'providers')!

    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(wrapper.text()).not.toContain('διαβιβάζουν')

    await toggle.trigger('click')

    expect(toggle.attributes('aria-expanded')).toBe('true')
    const region = wrapper.get(`#${toggle.attributes('aria-controls')}`)
    expect(region.find('p').text()).toBe('Αν συμφωνείς, χρησιμοποιούμε cookies και παρόμοιες τεχνολογίες για στατιστικά και για τη μέτρηση και εξατομίκευση διαφημίσεων, μέσω τρίτων παρόχων (Google Analytics, Meta), ορισμένοι από τους οποίους διαβιβάζουν δεδομένα εκτός ΕΕ. Μπορείς να αλλάξεις ή να ανακαλέσεις την επιλογή σου οποτεδήποτε από το κάτω μέρος κάθε σελίδας.')
    expect(region.find('a').attributes('href')).toBe('/cookies-policy')

    await toggle.trigger('click')

    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(wrapper.text()).not.toContain('διαβιβάζουν')
  })

  // HDPA 1/2020 §Γ7: refusing is as easy to see as accepting.
  it('draws "reject" and "accept" with the same colour, variant and size', async () => {
    const wrapper = await mountBanner()

    const weight = (key: string) => button(wrapper, key)!.classes().filter(name => !name.startsWith('lg:col-start')).sort()
    expect(weight('reject')).toEqual(weight('accept'))
    expect(weight('reject')).toContain('bg-(--ui-secondary)')
    expect(weight('reject')).toContain('min-h-11')
  })

  // On a short screen the disclosure must not push the answers off it:
  // the card caps its height to the screen above the dock and scrolls.
  // jsdom has no layout, so the classes are the contract.
  it('stands on the bottom dock and scrolls inside its own height cap', async () => {
    const wrapper = await mountBanner()

    const card = wrapper.get('section').classes()
    expect(card).toContain('bottom-(--dock-stack)')
    expect(card).toContain('max-h-[calc(100dvh-var(--dock-stack)-var(--dock-gap))]')
    expect(card).toContain('overflow-y-auto')
  })

  // Tab follows the DOM: the open disclosure is drawn below the answers on a
  // wide screen, so its policy link comes after them; a phone draws it above
  // them with `order`.
  it('puts the open disclosure after Reject and Accept in the DOM, and above them on a phone', async () => {
    const wrapper = await mountBanner()
    await button(wrapper, 'providers')!.trigger('click')

    const focusable = [...wrapper.get('section').element.querySelectorAll('button, a')].map(node => node.textContent?.trim())
    expect(focusable).toEqual([
      own(wrapper, 'providers'), own(wrapper, 'settings'), own(wrapper, 'reject'), own(wrapper, 'accept'), own(wrapper, 'policy'),
    ])
    const region = wrapper.get(`#${button(wrapper, 'providers')!.attributes('aria-controls')}`).classes()
    expect(region).toContain('order-1')
    expect(button(wrapper, 'reject')!.classes()).toContain('order-2')
    expect(region).toContain('lg:order-0')
  })

  // The corner buttons stand on the same dock at the end of the screen.
  it('keeps the bar clear of the corner buttons from lg', async () => {
    const card = (await mountBanner()).get('section').classes()

    expect(card).toContain('lg:inset-x-[calc(var(--dock-fab-size)+2*var(--dock-gap))]')
    expect(card).not.toContain('lg:inset-x-8')
  })

  it('names only the services this store has switched on, in the disclosure', async () => {
    setTenant({ gaTrackingId: 'G-1', googleAdsConversionId: '', metaPixelId: '', tiktokPixelId: 'T-1', openaiPixelId: 'O-1' })

    const wrapper = await mountBanner()
    await button(wrapper, 'providers')!.trigger('click')

    expect(wrapper.text()).toContain(own(wrapper, 'details', { services: 'Google Analytics, TikTok, OpenAI' }))
  })

  it('asks nothing of a store with no optional service', async () => {
    setTenant({ gaTrackingId: '', googleAdsConversionId: '', metaPixelId: '', tiktokPixelId: '', openaiPixelId: '' })

    const wrapper = await mountBanner()

    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('enables every category on "accept", remembers it, and goes away', async () => {
    const wrapper = await mountBanner()

    await button(wrapper, 'accept')!.trigger('click')
    await flushPromises()

    expect(state().isConsentGiven.value).toBe(true)
    expect(state().cookiesEnabledIds.value).toEqual([...NECESSARY, ...OPTIONAL])
    // What the next visit reads back.
    expect(decodeURIComponent(cookie(state().moduleOptions.cookieNameCookiesEnabledIds) ?? ''))
      .toBe([...NECESSARY, ...OPTIONAL].join(COOKIE_ID_SEPARATOR))
    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('keeps only the necessary categories on "reject" — a decision, so the banner goes', async () => {
    const wrapper = await mountBanner()

    await button(wrapper, 'reject')!.trigger('click')
    await flushPromises()

    expect(state().isConsentGiven.value).toBe(true)
    expect(state().cookiesEnabledIds.value).toEqual(NECESSARY)
    expect(decodeURIComponent(cookie(state().moduleOptions.cookieNameCookiesEnabledIds) ?? ''))
      .toBe(NECESSARY.join(COOKIE_ID_SEPARATOR))
    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('opens the preferences in place of the banner', async () => {
    const wrapper = await mountBanner()

    await button(wrapper, 'settings')!.trigger('click')

    expect(state().isModalActive.value).toBe(true)
    await vi.waitFor(() => expect(wrapper.find('[data-test="preferences"]').exists()).toBe(true))
    expect(wrapper.find('section').exists()).toBe(false)
  })

  // The banner unmounts while the preferences are open, so the sheet's focus
  // trap has nothing to return to; without this focus lands on <body>.
  it('returns focus to Settings when the preferences close without a decision', async () => {
    const wrapper = await mountSuspended(CookieConsent, { route: false, attachTo: document.body })
    try {
      await button(wrapper, 'settings')!.trigger('click')
      expect(wrapper.find('section').exists()).toBe(false)

      state().isModalActive.value = false
      await vi.waitFor(() => expect(document.activeElement).toBe(button(wrapper, 'settings')!.element))
    }
    finally {
      wrapper.unmount()
    }
  })

  it('leaves focus to the footer\'s own entry when the preferences were opened from there', async () => {
    const wrapper = await mountSuspended(CookieConsent, { route: false, attachTo: document.body })
    try {
      state().isModalActive.value = true
      await flushPromises()
      state().isModalActive.value = false
      await flushPromises()

      expect(document.activeElement).not.toBe(button(wrapper, 'settings')!.element)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('does not ask again once the visitor has decided', async () => {
    state().isConsentGiven.value = true

    const wrapper = await mountBanner()

    expect(wrapper.find('section').exists()).toBe(false)
  })
})
