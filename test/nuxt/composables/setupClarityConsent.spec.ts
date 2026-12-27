/**
 * setupClarityConsent (app/composables/setups.ts): tenant-only, loaded behind
 * analytics consent, told each decision through Clarity's consent API.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import type { EffectScope } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { setTenant } from '~~/test/helpers/tenant'

const { clarity, scriptClarityMock, triggerConsentMock, consent, paint } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  const clarity = vi.fn()
  return {
    clarity,
    scriptClarityMock: vi.fn(() => ({ proxy: { clarity } })),
    triggerConsentMock: vi.fn(() => 'consent-trigger'),
    consent: { given: ref(false), enabled: ref<string[]>([]) },
    // The next paint, held back by a test that must see what runs before it.
    paint: { held: null as Promise<void> | null },
  }
})
mockNuxtImport('useScriptClarity', () => scriptClarityMock)
mockNuxtImport('useScriptTriggerConsent', () => triggerConsentMock)
mockNuxtImport('useCookieControl', () => () => ({
  isConsentGiven: consent.given,
  cookiesEnabledIds: consent.enabled,
  moduleOptions: { cookies: { necessary: [], optional: [{ id: 'ad_storage' }, { id: 'analytics_storage' }] } },
}))
mockNuxtImport('afterNextPaint', () => () => paint.held ?? Promise.resolve())

const { setupClarityConsent: setup, setupConsentWithdrawal } = await import('~/composables/setups')

// In a scope of its own, as in a component: a watcher left running by one
// test would call Clarity during the next.
let scope: EffectScope
/** As `app.vue` calls them: a withdrawal holds the recording. */
const setupClarityConsent = () => scope.run(() => {
  setup()
  setupConsentWithdrawal()
})

const answer = async (...categories: string[]) => {
  consent.given.value = true
  consent.enabled.value = categories
  await flushPromises()
}

const triggerGate = () => {
  const options = triggerConsentMock.mock.calls[0] as unknown as [{ consent: { value: boolean } }]
  return options[0].consent
}

afterEach(() => scope.stop())

beforeEach(() => {
  scope = effectScope()
  paint.held = null
  vi.spyOn(window.location, 'reload').mockReturnValue(undefined)
  consent.given.value = false
  consent.enabled.value = []
  setTenant({ clarityProjectId: 'z8z79wsqeu' })
})

describe('setupClarityConsent', () => {
  it('does nothing for a store with no Clarity project', async () => {
    setTenant({ clarityProjectId: '' })

    setupClarityConsent()
    await answer('analytics_storage')

    expect(scriptClarityMock).not.toHaveBeenCalled()
    expect(clarity).not.toHaveBeenCalled()
  })

  it('registers the store\'s own project behind the consent trigger', () => {
    setupClarityConsent()

    expect(scriptClarityMock).toHaveBeenCalledWith({
      id: 'z8z79wsqeu',
      // bundle:false is load-bearing: bundling would fetch the vendor script
      // into the shared image at build time.
      scriptOptions: { trigger: 'consent-trigger', bundle: false },
    })
  })

  it('loads after the page is live, when what it asks not to have recorded is known', () => {
    setupClarityConsent()

    expect(triggerConsentMock).toHaveBeenCalledExactlyOnceWith({
      consent: expect.anything(),
      postConsentTrigger: 'onNuxtReady',
    })
  })

  it('loads only once the visitor answers the banner and allows analytics', async () => {
    consent.enabled.value = ['analytics_storage']

    scope.run(setup)
    await flushPromises()

    expect(triggerGate().value).toBe(false)
    expect(clarity).not.toHaveBeenCalled()

    await answer('ad_storage')
    expect(triggerGate().value).toBe(false)
    expect(clarity).not.toHaveBeenCalled()

    await answer('analytics_storage')
    expect(triggerGate().value).toBe(true)
  })

  it('sends a returning visitor\'s decision as soon as it is set up', async () => {
    consent.given.value = true
    consent.enabled.value = ['analytics_storage', 'ad_storage']

    setupClarityConsent()
    await flushPromises()

    expect(clarity).toHaveBeenCalledExactlyOnceWith('consentv2', {
      ad_Storage: 'granted',
      analytics_Storage: 'granted',
    })
  })

  it('tells Clarity when ads are refused and analytics allowed', async () => {
    setupClarityConsent()

    await answer('analytics_storage')

    expect(clarity).toHaveBeenCalledExactlyOnceWith('consentv2', {
      ad_Storage: 'denied',
      analytics_Storage: 'granted',
    })
  })

  // Told of the withdrawal itself, Clarity would start again without cookies.
  it('stops Clarity and erases its cookies when analytics consent is withdrawn, without waiting for the paint', async () => {
    document.cookie = '_clck=visitor; Path=/'
    setupClarityConsent()
    await answer('analytics_storage')
    clarity.mockClear()
    paint.held = new Promise(() => {})

    await answer()

    expect(clarity.mock.calls).toEqual([['stop']])
    // happy-dom drops an expired cookie a millisecond late.
    await vi.waitFor(() => expect(document.cookie).not.toContain('_clck'))
  })

  it('records nothing more of a page that something under way keeps from being loaded again', async () => {
    const underWay = ref(true)
    scope.run(() => usePageHold().holdWhile(() => underWay.value))
    setupClarityConsent()
    await answer('analytics_storage')
    clarity.mockClear()

    await answer()
    expect([clarity.mock.calls, vi.mocked(window.location.reload).mock.calls]).toEqual([[['stop']], []])

    underWay.value = false
    await flushPromises()
    expect(clarity.mock.calls).toEqual([['stop']])
    expect(window.location.reload).toHaveBeenCalledOnce()
  })

  it('sends nothing to a visitor who refused from the start', async () => {
    setupClarityConsent()

    await answer('ad_storage')

    expect(clarity).not.toHaveBeenCalled()
  })

  it('waits for the next paint before it tells Clarity of a consent', async () => {
    setupClarityConsent()
    paint.held = new Promise(() => {})

    await answer('analytics_storage')

    expect(clarity).not.toHaveBeenCalled()
  })
})

/**
 * A page that asks not to be recorded (`useRecordingHold`). What Clarity does
 * with these calls was measured with its real tag; here, that each is sent
 * once and in the order its queue needs.
 */
describe('setupClarityConsent, on a page that is not to be recorded', () => {
  let parts: EffectScope[]
  /** A part of the page that holds the recording, until `stop()`. */
  const part = (active = ref(true)) => {
    const page = effectScope(true)
    page.run(() => useRecordingHold().holdWhile(() => active.value))
    parts.push(page)
    return page
  }
  const restoredPage = (persisted: boolean) =>
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted }))

  beforeEach(async () => {
    parts = []
    setupClarityConsent()
    await answer('analytics_storage')
    clarity.mockClear()
  })
  afterEach(() => parts.forEach(page => page.stop()))

  it('stops before the part is drawn, and starts once it is out of the page', async () => {
    const page = part()
    // At once: no tick in which a press could be recorded.
    expect(clarity.mock.calls).toEqual([['stop']])

    page.stop()
    expect(clarity.mock.calls).toEqual([['stop']])
    await nextTick()
    expect(clarity.mock.calls).toEqual([['stop'], ['start', {}]])
  })

  it('follows a part that comes and goes on the same page', async () => {
    const active = ref(false)
    part(active)
    expect(clarity).not.toHaveBeenCalled()

    active.value = true
    active.value = false
    await nextTick()
    expect(clarity.mock.calls).toEqual([['stop'], ['start', {}]])
  })

  it.each(['before', 'after'])('stays stopped, with one stop, when the next page asks for it %s this one is gone', async (order) => {
    const first = part()
    if (order === 'before') part()
    first.stop()
    if (order === 'after') part()
    await nextTick()

    expect(clarity.mock.calls).toEqual([['stop']])
  })

  it('stops the start Clarity makes itself on a page restored from the back/forward cache', () => {
    const page = part()
    clarity.mockClear()
    restoredPage(false)
    expect(clarity).not.toHaveBeenCalled()

    restoredPage(true)
    expect(clarity.mock.calls).toEqual([['stop']])
    page.stop()
  })

  it('leaves a restored page that may be recorded alone', () => {
    restoredPage(true)

    expect(clarity).not.toHaveBeenCalled()
  })

  it('erases Clarity\'s cookies itself when consent is withdrawn there, and leaves it stopped', async () => {
    document.cookie = '_clck=visitor; Path=/'
    document.cookie = '_clsk=session; Path=/'
    document.cookie = 'other=kept; Path=/'
    const page = part()
    clarity.mockClear()

    await answer()

    // happy-dom drops an expired cookie a millisecond late.
    await vi.waitFor(() =>
      expect(document.cookie.split('; ').filter(cookie => /^(_cl|other)/.test(cookie))).toEqual(['other=kept']))
    page.stop()
    await nextTick()
    expect(clarity).not.toHaveBeenCalled()
  })

  it('starts for a visitor who allows analytics after leaving it', async () => {
    scope.stop()
    scope = effectScope()
    await answer()
    setupClarityConsent()
    await nextTick()
    clarity.mockClear()
    part().stop()
    await nextTick()
    expect(clarity.mock.calls).toEqual([['stop']])

    await answer('analytics_storage')
    expect(clarity.mock.calls.slice(1)).toEqual([
      ['start', {}],
      ['consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' }],
    ])
  })
})
