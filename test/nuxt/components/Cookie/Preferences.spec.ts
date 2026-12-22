import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { effectScope } from 'vue'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import type { Window as HappyDOMWindow } from 'happy-dom'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import CookiePreferences from '~/components/Cookie/Preferences.vue'
import { resetConsent as clearConsent, setConsent } from '~~/test/helpers/consent'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The platform's cookie preferences: one switch per group, the
 * necessary groups on and locked. Switching changes only the working
 * choice; "Save choices" and "Reject optional" decide.
 *
 * It drives the app's REAL consent state, configured by `cookieControl`
 * in nuxt.config.ts (two necessary categories, six optional). `UModal`
 * teleports its content to `document.body`, outside the wrapper.
 */
const NECESSARY = ['n', 'functionality_storage']
const SERVICES = { gaTrackingId: 'G-1', googleAdsConversionId: '', metaPixelId: '1', tiktokPixelId: '', openaiPixelId: '', clarityProjectId: 'c' }

const state = () => useCookieControl()

function resetConsent() {
  clearConsent()
  state().isModalActive.value = false
}

/** A decision already on record — the preferences re-opened from the footer. */
function consentGiven(enabled: string[]) {
  setConsent(true, enabled)
}

async function open() {
  state().isModalActive.value = true
  const wrapper = await mountSuspended(CookiePreferences, { route: false })
  await flushPromises()
  return wrapper
}

const own = (wrapper: VueWrapper, key: string) =>
  (wrapper.vm as unknown as { t: (k: string) => string }).t(key)

/** A group's switch, through its `<label for>`. */
function groupSwitch(wrapper: VueWrapper, group: string): HTMLButtonElement {
  const name = own(wrapper, `groups.${group}.label`)
  const label = [...document.querySelectorAll('[role="dialog"] label')].find(node => node.textContent?.trim() === name)
  const control = label && document.getElementById(label.getAttribute('for') ?? '')
  if (!control) throw new Error(`no switch labelled ${JSON.stringify(name)}`)
  return control as HTMLButtonElement
}

const isOn = (wrapper: VueWrapper, group: string) => groupSwitch(wrapper, group).getAttribute('aria-checked') === 'true'

function footerButton(wrapper: VueWrapper, key: string) {
  const button = [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')]
    .find(node => node.textContent?.trim() === own(wrapper, key))
  if (!button) throw new Error(`no ${key} button`)
  return button
}

/** A group's row in the open dialog, found by its label. */
function groupRow(wrapper: VueWrapper, group: string): HTMLElement {
  const name = own(wrapper, `groups.${group}.label`)
  const row = [...document.querySelectorAll<HTMLElement>('[role="dialog"] li')].find(node => node.textContent?.includes(name))
  if (!row) throw new Error(`no row for ${group}`)
  return row
}

async function atViewportWidth(width: number, run: () => Promise<void>) {
  const { happyDOM } = window as unknown as HappyDOMWindow
  const before = window.innerWidth
  const height = window.innerHeight
  happyDOM.setViewport({ width, height })
  try {
    await run()
  }
  finally {
    happyDOM.setViewport({ width: before, height })
  }
}

describe('Cookie/Preferences', () => {
  beforeEach(() => {
    resetConsent()
    setTenant(SERVICES)
  })
  afterEach(resetConsent)

  it('opens on a first visit with the necessary groups always on, without a switch, and every optional group off', async () => {
    const wrapper = await open()

    expect(['necessary', 'functionality'].map(group => [group, groupRow(wrapper, group).querySelector('[role="switch"]'), groupRow(wrapper, group).textContent!.includes(own(wrapper, 'always_on'))]))
      .toEqual([
        ['necessary', null, true],
        ['functionality', null, true],
      ])
    expect(['analytics', 'advertising', 'personalization'].map(group => [group, isOn(wrapper, group), groupSwitch(wrapper, group).disabled]))
      .toEqual([
        ['analytics', false, false],
        ['advertising', false, false],
        ['personalization', false, false],
      ])
  })

  it('names the store\'s providers under statistics and advertising, and under no other group', async () => {
    const wrapper = await open()

    expect(groupRow(wrapper, 'analytics').textContent).toContain('Google Analytics, Microsoft Clarity')
    // Google's one tag loads on either category, so advertising names it too.
    expect(groupRow(wrapper, 'advertising').textContent).toContain('Google Analytics, Meta')
    expect(groupRow(wrapper, 'advertising').textContent).not.toContain('Clarity')
    for (const group of ['necessary', 'functionality', 'personalization'])
      expect(groupRow(wrapper, group).textContent).not.toMatch(/Google|Meta|Clarity|TikTok|OpenAI/)
  })

  it('names Google Ads under statistics too for a store whose Google tag has only an Ads id', async () => {
    setTenant({ ...SERVICES, gaTrackingId: '', googleAdsConversionId: 'AW-1', metaPixelId: '', clarityProjectId: '' })
    const wrapper = await open()

    expect(groupRow(wrapper, 'analytics').textContent).toContain('Google Ads')
    expect(groupRow(wrapper, 'advertising').textContent).toContain('Google Ads')
  })

  it('says some providers transfer data outside the EU, that the choice can be changed from the bottom of every page, and links the policy', async () => {
    const wrapper = await open()

    const dialog = document.querySelector('[role="dialog"]')!
    expect(own(wrapper, 'transfer')).toBe('Ορισμένοι πάροχοι διαβιβάζουν δεδομένα εκτός ΕΕ. Αλλάζεις την επιλογή σου οποτεδήποτε από το κάτω μέρος κάθε σελίδας.')
    expect(dialog.textContent).toContain(own(wrapper, 'transfer'))
    expect(dialog.querySelector('a')!.getAttribute('href')).toBe('/cookies-policy')
  })

  it('draws a bottom sheet on a phone and a modal on a wide screen, with the same answers', async () => {
    await atViewportWidth(390, async () => {
      const wrapper = await open()
      expect(document.querySelector('[data-vaul-drawer]')).not.toBeNull()
      expect(footerButton(wrapper, 'reject_all')).toBeTruthy()
      wrapper.unmount()
      state().isModalActive.value = false
      await flushPromises()
    })
    await atViewportWidth(1280, async () => {
      const wrapper = await open()
      expect(document.querySelector('[data-vaul-drawer]')).toBeNull()
      expect(footerButton(wrapper, 'reject_all')).toBeTruthy()
      wrapper.unmount()
    })
  })

  it('enables every category on "accept all", whatever was switched, and closes', async () => {
    const wrapper = await open()

    footerButton(wrapper, 'accept_all').click()
    await flushPromises()

    expect(state().isConsentGiven.value).toBe(true)
    expect([...state().cookiesEnabledIds.value!].sort())
      .toEqual([...NECESSARY, 'ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage', 'personalization_storage'].sort())
    expect(state().isModalActive.value).toBe(false)
  })

  // Google Analytics sets a device identifier and Clarity records sessions:
  // the group is never called anonymous.
  it('describes the analytics group as device-identified statistics and recordings, not anonymous ones', async () => {
    const wrapper = await open()

    const dialog = document.querySelector('[role="dialog"]')!.textContent!
    expect(own(wrapper, 'groups.analytics.description')).toBe('Στατιστικά επισκεψιμότητας με αναγνωριστικό της συσκευής σου και, όπου χρησιμοποιείται, καταγραφή των επισκέψεων για τη βελτίωση των σελίδων.')
    expect(dialog).toContain(own(wrapper, 'groups.analytics.description'))
    expect(dialog).not.toContain('Ανώνυμα')
  })

  // The invitation and the refusal of marketing email are necessary cookies
  // nobody is asked about, so the group says what they are and how long each stays.
  it('names a friend\'s invitation, a refusal of marketing email and how long each is kept under the necessary cookies', async () => {
    const wrapper = await open()

    const description = own(wrapper, 'groups.necessary.description')
    expect(description).toBe(`Καλάθι, ολοκλήρωση αγοράς και σύνδεση. Αν ήρθες με πρόσκληση φίλου, την κρατάμε έως ${REFERRAL_COOKIE_MAX_AGE / 86_400} ημέρες. Αν στην εγγραφή αρνηθείς τα email και συνεχίσεις με λογαριασμό άλλης υπηρεσίας, κρατάμε την άρνησή σου έως ${MARKETING_OPT_OUT_COOKIE_MAX_AGE / 60} λεπτά.`)
    expect(groupRow(wrapper, 'necessary').textContent).toContain(description)
  })

  // HDPA 1/2020 §Γ7: no answer is drawn heavier than another.
  it('draws "reject all" and "accept all" with the same colour, variant and size', async () => {
    const wrapper = await open()

    const weight = (key: string) => footerButton(wrapper, key).className.split(/\s+/).filter(Boolean).sort()
    expect(weight('reject_all')).toEqual(weight('accept_all'))
    expect(weight('reject_all')).toContain('bg-(--ui-secondary)')
    expect(weight('reject_all')).not.toContain('ring-inset')
  })

  it('shows a group on when the decision on record holds all of its categories', async () => {
    consentGiven([...NECESSARY, 'analytics_storage', 'ad_storage'])

    const wrapper = await open()

    expect(isOn(wrapper, 'analytics')).toBe(true)
    // Advertising is three categories; one of them is not a yes.
    expect(isOn(wrapper, 'advertising')).toBe(false)
  })

  it('decides nothing while switching, and saves every category of the groups switched on', async () => {
    const wrapper = await open()

    groupSwitch(wrapper, 'advertising').click()
    groupSwitch(wrapper, 'analytics').click()
    await flushPromises()
    expect(state().isConsentGiven.value).toBe(false)

    footerButton(wrapper, 'save').click()
    await flushPromises()

    expect(state().isConsentGiven.value).toBe(true)
    expect([...state().cookiesEnabledIds.value!].sort())
      .toEqual([...NECESSARY, 'ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage'].sort())
    expect(state().isModalActive.value).toBe(false)
  })

  // A record the old per-category modal could write: one of advertising's
  // three categories. The switch reads off, so saving must not keep it.
  it('drops a partly granted group on "save choices", as its switch shows, and the withdrawal reloads', async () => {
    consentGiven([...NECESSARY, 'ad_storage'])
    const reload = vi.fn()
    vi.stubGlobal('location', { pathname: '/', search: '', reload })
    const scope = effectScope()
    scope.run(() => setupConsentWithdrawal())
    try {
      const wrapper = await open()
      expect(isOn(wrapper, 'advertising')).toBe(false)

      footerButton(wrapper, 'save').click()
      await flushPromises()

      expect(state().cookiesEnabledIds.value).toEqual(NECESSARY)
      await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce())
    }
    finally {
      scope.stop()
      vi.unstubAllGlobals()
    }
  })

  it('keeps only the necessary categories on "reject all", whatever was switched', async () => {
    consentGiven([...NECESSARY, 'analytics_storage'])
    const wrapper = await open()
    groupSwitch(wrapper, 'personalization').click()
    await flushPromises()

    footerButton(wrapper, 'reject_all').click()
    await flushPromises()

    expect(state().cookiesEnabledIds.value).toEqual(NECESSARY)
    expect(state().isModalActive.value).toBe(false)
  })
})
