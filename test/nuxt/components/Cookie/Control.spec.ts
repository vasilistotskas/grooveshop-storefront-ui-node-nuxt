import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { COOKIE_ID_SEPARATOR } from '#cookie-control/types'
import CookieControl from '~/components/Cookie/Control.vue'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The GDPR consent banner. It drives the app's REAL consent state
 * (`useCookieControl()` is the cookie plugin's `$cookies`), configured
 * by `cookieControl` in nuxt.config.ts: two necessary categories and six
 * optional ones. That state is app-wide, so it is reset around every
 * test, and the two consent cookies are expired again afterwards. The
 * button labels are the component's own `<i18n>` (el). Webside's banner,
 * drawn like the platform's only where the store uses an optional service.
 */
const COPY = { accept: 'Αποδοχή', decline: 'Απόρριψη', settings: 'Ρυθμίσεις cookies' }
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

/**
 * The modal is rendered `<LazyCookieModal>`, which Nuxt compiles to a
 * direct async import that no stub key matches — so its module is mocked.
 */
vi.mock('~/components/Cookie/Modal.vue', () => ({ default: { template: '<div data-test="modal" />' } }))

const mountBanner = () => mountSuspended(CookieControl, { route: false })

const button = (wrapper: VueWrapper, label: string) =>
  wrapper.findAll('button').find(b => b.text() === label)

/** The value the browser holds for `name`, as the plugin reads it back on the next visit. */
const cookie = (name: string) =>
  document.cookie.split('; ').find(pair => pair.startsWith(`${name}=`))?.slice(name.length + 1)

describe('Cookie/Control', () => {
  beforeEach(() => {
    resetConsent()
    setTenant({ gaTrackingId: '', googleAdsConversionId: '', metaPixelId: '123', tiktokPixelId: '', openaiPixelId: '' })
  })
  afterEach(resetConsent)

  // HDPA 1/2020 §Γ7: no answer is drawn heavier than another.
  it('draws the settings, accept and decline buttons with the same colour and variant', async () => {
    const wrapper = await mountBanner()

    const weight = (label: string) => button(wrapper, label)!.classes().sort()
    expect(weight(COPY.accept)).toEqual(weight(COPY.decline))
    expect(weight(COPY.settings)).toEqual(weight(COPY.decline))
    expect(weight(COPY.decline)).toContain('ring-inset')
    expect(weight(COPY.decline)).not.toContain('bg-secondary')
  })

  it('names the services the consent is for', async () => {
    setTenant({ gaTrackingId: 'G-1', googleAdsConversionId: '', metaPixelId: '', tiktokPixelId: '', openaiPixelId: '', clarityProjectId: 'c' })

    const wrapper = await mountBanner()

    expect(wrapper.text()).toContain('Google Analytics, Microsoft Clarity')
  })

  it('says the cookies and similar technologies are for analytics and ads, through third parties that transfer data outside the EU, and that the choice can be withdrawn', async () => {
    setTenant({ gaTrackingId: 'G-1', googleAdsConversionId: '', metaPixelId: '1', tiktokPixelId: '', openaiPixelId: '', clarityProjectId: '' })

    const wrapper = await mountBanner()

    expect(wrapper.text()).toContain('Χρησιμοποιούμε τα απαραίτητα cookies για να λειτουργεί το κατάστημα. Αν συμφωνείς, χρησιμοποιούμε και cookies και παρόμοιες τεχνολογίες για στατιστικά και για τη μέτρηση και εξατομίκευση διαφημίσεων, μέσω τρίτων παρόχων (Google Analytics, Meta), ορισμένοι από τους οποίους διαβιβάζουν δεδομένα εκτός ΕΕ. Μπορείς να αλλάξεις ή να ανακαλέσεις την επιλογή σου οποτεδήποτε από το κάτω μέρος κάθε σελίδας.')
  })

  it('names only the services the store uses, in the page\'s language', async () => {
    setTenant({ availableLocales: ['el', 'en'], gaTrackingId: '', googleAdsConversionId: '', metaPixelId: '1', tiktokPixelId: '', openaiPixelId: '', clarityProjectId: '' })
    const { $i18n } = useNuxtApp()

    await $i18n.setLocale('en')
    try {
      const text = (await mountBanner()).text()

      expect(text).toContain('through third-party providers (Meta), some of which transfer data outside the EU.')
      expect(text).not.toContain('Google')
      expect(text).not.toContain('Clarity')
    }
    finally {
      await $i18n.setLocale('el')
    }
  })

  it('asks a visitor who has not decided yet', async () => {
    const wrapper = await mountBanner()

    expect(wrapper.find('h2').exists()).toBe(true)
    expect([COPY.settings, COPY.accept, COPY.decline].map(label => button(wrapper, label)?.text()))
      .toEqual([COPY.settings, COPY.accept, COPY.decline])
  })

  it('asks nothing of a store with no optional service', async () => {
    setTenant({ gaTrackingId: '', googleAdsConversionId: '', metaPixelId: '', tiktokPixelId: '', openaiPixelId: '' })

    const wrapper = await mountBanner()

    expect(wrapper.find('h2').exists()).toBe(false)
    expect(button(wrapper, COPY.accept)).toBeUndefined()
  })

  it('enables every category on accept, remembers it, and goes away', async () => {
    const wrapper = await mountBanner()

    await button(wrapper, COPY.accept)!.trigger('click')
    await flushPromises()

    expect(state().isConsentGiven.value).toBe(true)
    expect(state().cookiesEnabledIds.value).toEqual([...NECESSARY, ...OPTIONAL])
    // What the next visit reads back.
    expect(decodeURIComponent(cookie(state().moduleOptions.cookieNameCookiesEnabledIds) ?? ''))
      .toBe([...NECESSARY, ...OPTIONAL].join(COOKIE_ID_SEPARATOR))
    expect(button(wrapper, COPY.accept)).toBeUndefined()
  })

  it('keeps only the necessary categories on decline — a decision, so the banner goes', async () => {
    const wrapper = await mountBanner()

    await button(wrapper, COPY.decline)!.trigger('click')
    await flushPromises()

    expect(state().isConsentGiven.value).toBe(true)
    expect(state().cookiesEnabledIds.value).toEqual(NECESSARY)
    expect(button(wrapper, COPY.decline)).toBeUndefined()
  })

  it('opens the settings modal from the banner', async () => {
    const wrapper = await mountBanner()

    await button(wrapper, COPY.settings)!.trigger('click')

    expect(state().isModalActive.value).toBe(true)
    await vi.waitFor(() => expect(wrapper.find('[data-test="modal"]').exists()).toBe(true))
  })

  // Three large buttons are wider than a small phone: without wrapping,
  // the last one — Decline, which must be as easy to reach as Accept —
  // ran off the screen. Only below `md`: a row that may wrap may also
  // shrink, and beside the text on a wide screen it stacked its buttons.
  // jsdom has no layout, so the classes are the contract.
  it('lets its buttons wrap onto a second line on a phone, and only there', async () => {
    const wrapper = await mountBanner()

    const row = button(wrapper, COPY.decline)!.element.parentElement!
    expect(row.classList).toContain('max-md:flex-wrap')
    expect(row.classList).not.toContain('flex-wrap')
  })

  // On a short screen the longer text must not push the title off it, or
  // the buttons with it: the text scrolls inside the card, the answers stay.
  // jsdom has no layout, so the classes are the contract.
  it('scrolls its text and keeps the buttons outside the scrolling part', async () => {
    const wrapper = await mountBanner()

    const card = wrapper.get('aside > div')
    expect(card.classes()).toContain('flex')
    expect(card.classes()).toContain('flex-col')
    expect(card.classes().some(name => name.startsWith('max-h-'))).toBe(true)
    expect(card.classes()).not.toContain('overflow-y-auto')
    const scroller = wrapper.get('h2').element.parentElement!
    expect(scroller.classList).toContain('max-lg:overflow-y-auto')
    expect(scroller.contains(button(wrapper, COPY.decline)!.element)).toBe(false)
    expect(button(wrapper, COPY.decline)!.element.parentElement!.classList).toContain('shrink-0')
  })

  it('does not ask again once the visitor has decided', async () => {
    state().isConsentGiven.value = true

    const wrapper = await mountBanner()

    expect(button(wrapper, COPY.accept)).toBeUndefined()
  })
})
