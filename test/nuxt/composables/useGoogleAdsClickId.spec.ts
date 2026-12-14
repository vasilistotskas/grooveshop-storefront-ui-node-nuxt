import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const STORAGE_KEY = 'google-ads-click-id'
const BASE_TIME = new Date('2026-12-14T12:00:00Z').getTime()

function setConsent(given: boolean, ids: string[] = []) {
  const { isConsentGiven, cookiesEnabledIds } = useCookieControl()
  isConsentGiven.value = given
  cookiesEnabledIds.value = ids
}

describe('useGoogleAdsClickId', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(BASE_TIME)
    window.localStorage.clear()
    setConsent(true, ['n', 'ad_storage', 'ad_user_data', 'ad_personalization'])
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('stores gclid in localStorage with kind, value and timestamp when ad_storage is granted', () => {
    useGoogleAdsClickId().capture({ gclid: 'Cj0KCQjw_abc-123' })

    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!)).toEqual({
      kind: 'gclid',
      value: 'Cj0KCQjw_abc-123',
      at: BASE_TIME,
    })
    expect(useGoogleAdsClickId().read()).toEqual({
      kind: 'gclid',
      value: 'Cj0KCQjw_abc-123',
      at: BASE_TIME,
    })
  })

  it('does not store or read when ad_storage consent is missing or isConsentGiven is false', () => {
    setConsent(true, ['n', 'analytics_storage'])
    useGoogleAdsClickId().capture({ gclid: 'abc123' })
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull()

    setConsent(false, ['n', 'ad_storage'])
    useGoogleAdsClickId().capture({ gclid: 'abc123' })
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull()

    // Even if an entry exists in storage, read() and getContext() return nothing without consent.
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ kind: 'gclid', value: 'abc123', at: BASE_TIME }))
    expect(useGoogleAdsClickId().read()).toBeNull()
    expect(useGoogleAdsClickId().getContext()).toBeUndefined()
  })

  it.each([
    { label: 'absent', query: { gclid: 'valid_1' }, accepted: true },
    { label: 'empty', query: { gclid: 'valid_2', gclsrc: '' }, accepted: true },
    { label: 'aw', query: { gclid: 'valid_3', gclsrc: 'aw' }, accepted: true },
    { label: 'aw.ds', query: { gclid: 'valid_4', gclsrc: 'aw.ds' }, accepted: true },
    { label: 'ds', query: { gclid: 'rejected_1', gclsrc: 'ds' }, accepted: false },
    { label: '3p.ds', query: { gclid: 'rejected_2', gclsrc: '3p.ds' }, accepted: false },
    { label: 'dc', query: { gclid: 'rejected_3', gclsrc: 'dc' }, accepted: false },
  ])('applies the gclsrc rule for gclid when gclsrc is $label', ({ query, accepted }) => {
    useGoogleAdsClickId().capture(query)

    if (accepted) {
      expect(useGoogleAdsClickId().read()?.value).toBe(query.gclid)
    }
    else {
      expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull()
      expect(useGoogleAdsClickId().read()).toBeNull()
    }
  })

  it.each(['gbraid', 'wbraid'] as const)('stores %s regardless of gclsrc', (kind) => {
    useGoogleAdsClickId().capture({ [kind]: 'iOS_click-99', gclsrc: 'ds' })

    expect(useGoogleAdsClickId().read()).toEqual({
      kind,
      value: 'iOS_click-99',
      at: BASE_TIME,
    })
  })

  it('picks gclid over gbraid over wbraid on the same URL, falling back when gclid is rejected', () => {
    useGoogleAdsClickId().capture({ gclid: 'g1', gbraid: 'gb1', wbraid: 'wb1' })
    expect(useGoogleAdsClickId().read()?.kind).toBe('gclid')

    window.localStorage.clear()
    useGoogleAdsClickId().capture({ gclid: 'g1', gclsrc: 'ds', gbraid: 'gb1', wbraid: 'wb1' })
    expect(useGoogleAdsClickId().read()).toEqual({ kind: 'gbraid', value: 'gb1', at: BASE_TIME })
  })

  it('lets the newest click win and preserves the stored click on a visit without one', () => {
    useGoogleAdsClickId().capture({ gclid: 'first_click' })

    vi.setSystemTime(BASE_TIME + 10_000)
    useGoogleAdsClickId().capture({ utm_source: 'newsletter' })
    expect(useGoogleAdsClickId().read()).toEqual({ kind: 'gclid', value: 'first_click', at: BASE_TIME })

    vi.setSystemTime(BASE_TIME + 20_000)
    useGoogleAdsClickId().capture({ gbraid: 'second_click' })
    expect(useGoogleAdsClickId().read()).toEqual({
      kind: 'gbraid',
      value: 'second_click',
      at: BASE_TIME + 20_000,
    })
  })

  it.each([
    '',
    ' leading-space',
    'has space',
    'has.dot',
    'has/slash',
    'has%20pct',
    'a'.repeat(513),
  ])('drops click id failing the pattern (%j) without overwriting an existing valid one', (bad) => {
    useGoogleAdsClickId().capture({ gclid: 'existing_valid' })
    useGoogleAdsClickId().capture({ gclid: bad })

    expect(useGoogleAdsClickId().read()?.value).toBe('existing_valid')
  })

  it('accepts a 512-character click id at the pattern upper bound', () => {
    const maxLen = 'A'.repeat(512)
    useGoogleAdsClickId().capture({ wbraid: maxLen })

    expect(useGoogleAdsClickId().read()?.value).toBe(maxLen)
  })

  it('reads back within 90 days and expires (and removes) after 90 days', () => {
    useGoogleAdsClickId().capture({ gclid: 'within_90_days' })

    vi.setSystemTime(BASE_TIME + GOOGLE_ADS_CLICK_ID_TTL_MS)
    expect(useGoogleAdsClickId().read()?.value).toBe('within_90_days')

    vi.setSystemTime(BASE_TIME + GOOGLE_ADS_CLICK_ID_TTL_MS + 1)
    expect(useGoogleAdsClickId().read()).toBeNull()
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('builds GoogleAdsContextRequest with current adUserData and adPersonalization flags', () => {
    setConsent(true, ['n', 'ad_storage', 'ad_user_data'])
    useGoogleAdsClickId().capture({ gbraid: 'gb_123' })

    const context = useGoogleAdsClickId().getContext()

    expect(context).toEqual({
      gbraid: 'gb_123',
      adUserData: true,
      adPersonalization: false,
    })
    expect(zGoogleAdsContextRequest.safeParse(context).success).toBe(true)
  })

  it('clears the stored entry', () => {
    useGoogleAdsClickId().capture({ gclid: 'to_clear' })
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull()

    useGoogleAdsClickId().clear()
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('treats corrupt or foreign storage as empty', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not json')
    expect(useGoogleAdsClickId().read()).toBeNull()

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ kind: 'fbclid', value: 'abc', at: BASE_TIME }))
    expect(useGoogleAdsClickId().read()).toBeNull()

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ kind: 'gclid', value: 'bad.value', at: BASE_TIME }))
    expect(useGoogleAdsClickId().read()).toBeNull()
  })
})
