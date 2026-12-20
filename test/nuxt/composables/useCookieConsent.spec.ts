import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { resetConsent, setConsent } from '~~/test/helpers/consent'
import { setTenant } from '~~/test/helpers/tenant'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const NECESSARY = ['n', 'functionality_storage']
const OPTIONAL = ['ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage', 'personalization_storage']

/**
 * `useCookieConsent().save()` is the one writer of the consent cookies and
 * reports `consent_decision` once, from the tab where the visitor decided,
 * only when the save resolves the banner (no decision counted before it).
 */
describe('useCookieConsent', () => {
  beforeEach(() => {
    resetConsent()
    setTenant({
      gaTrackingId: 'G-1',
      googleAdsConversionId: '',
      metaPixelId: '123',
      tiktokPixelId: '',
      openaiPixelId: '',
      clarityProjectId: '',
    })
    api.routes({ '/api/analytics/cookie-consent': {} })
  })

  afterEach(() => {
    resetConsent()
  })

  const decisionCalls = () =>
    api.callsTo('/api/analytics/cookie-consent')

  it('posts accept_all with every written id when acceptAll resolves the banner', async () => {
    useCookieConsent().acceptAll()
    await flushPromises()

    expect(decisionCalls()).toHaveLength(1)
    expect(decisionCalls()[0]!.options).toEqual({
      method: 'POST',
      keepalive: true,
      body: {
        event: 'consent_decision',
        decision: 'accept_all',
        enabledIds: [...NECESSARY, ...OPTIONAL],
      },
    })
  })

  it('posts decline_all with only the necessary ids when necessaryOnly resolves the banner', async () => {
    useCookieConsent().necessaryOnly()
    await flushPromises()

    expect(decisionCalls()).toHaveLength(1)
    expect(decisionCalls()[0]!.options).toEqual({
      method: 'POST',
      keepalive: true,
      body: {
        event: 'consent_decision',
        decision: 'decline_all',
        enabledIds: NECESSARY,
      },
    })
  })

  it('posts accept_partial with the written ids when save enables a subset of optional categories', async () => {
    useCookieConsent().save(['analytics_storage'])
    await flushPromises()

    expect(decisionCalls()).toHaveLength(1)
    expect(decisionCalls()[0]!.options).toEqual({
      method: 'POST',
      keepalive: true,
      body: {
        event: 'consent_decision',
        decision: 'accept_partial',
        enabledIds: [...NECESSARY, 'analytics_storage'],
      },
    })
  })

  it('posts nothing when a decision already counts', async () => {
    setConsent(true, NECESSARY)

    useCookieConsent().save(['analytics_storage'])
    useCookieConsent().acceptAll()
    useCookieConsent().necessaryOnly()
    await flushPromises()

    expect(decisionCalls()).toEqual([])
  })
})
