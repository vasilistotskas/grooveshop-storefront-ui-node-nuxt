/**
 * Tests for app/composables/useTikTokPixel.ts and
 * setupTikTokPixelConsent (app/composables/setups.ts) — both are
 * TENANT-ONLY, no platform/env fallback (every tenant provisions its own
 * Pixel; a shared id would mix ad accounts across merchants), mirroring
 * useMetaPixel/setupMetaPixelConsent.
 */
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { setTenant } from '~~/test/helpers/tenant'

const { scriptTikTokPixelMock, triggerConsentMock } = vi.hoisted(() => ({
  scriptTikTokPixelMock: vi.fn(() => ({ proxy: { ttq: { track: vi.fn() } } })),
  triggerConsentMock: vi.fn(() => 'consent-trigger'),
}))
mockNuxtImport('useScriptTikTokPixel', () => scriptTikTokPixelMock)
mockNuxtImport('useScriptTriggerConsent', () => triggerConsentMock)

mockNuxtImport('useCookieControl', () => () => ({
  isConsentGiven: { value: true },
  cookiesEnabledIds: { value: ['ad_storage'] },
}))

const { useTikTokPixel } = await import('~/composables/useTikTokPixel')
const { setupTikTokPixelConsent } = await import('~/composables/setups')

describe('useTikTokPixel — tenant-only pixel id resolution', () => {
  it('is provisioned and registers the tenant pixel id when the tenant has one', () => {
    setTenant({ tiktokPixelId: 'TENANT_TT_ID' })

    const { isProvisioned } = useTikTokPixel()

    expect(isProvisioned).toBe(true)
    expect(scriptTikTokPixelMock).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'TENANT_TT_ID' }),
    )
  })

  it('is not provisioned when the tenant has no pixel id', () => {
    setTenant({ tiktokPixelId: '' })

    const { isProvisioned } = useTikTokPixel()

    expect(isProvisioned).toBe(false)
    expect(scriptTikTokPixelMock).not.toHaveBeenCalled()
  })
})

describe('setupTikTokPixelConsent — tenant-only pixel id resolution', () => {
  // As the registry leaves it: the queue, with no options for the pixel.
  beforeEach(() => {
    window.ttq = Object.assign([], { _o: { TENANT_TT_ID: {}, OTHER: { kept: true } } }) as unknown as typeof window.ttq
  })
  afterEach(() => {
    Reflect.deleteProperty(window, 'ttq')
  })

  it('turns TikTok\'s automatic events off for the tenant\'s pixel', () => {
    setTenant({ tiktokPixelId: 'TENANT_TT_ID' })

    setupTikTokPixelConsent()

    expect(window.ttq._o).toEqual({ TENANT_TT_ID: { autoConfig: false }, OTHER: { kept: true } })
  })

  it('registers the tenant pixel id behind the consent trigger', () => {
    setTenant({ tiktokPixelId: 'TENANT_TT_ID' })

    setupTikTokPixelConsent()

    expect(scriptTikTokPixelMock).toHaveBeenCalledWith({
      id: 'TENANT_TT_ID',
      // bundle:false is load-bearing: bundling would fetch the vendor
      // script into the shared image at build time (per-tenant
      // analytics must load from the vendor at runtime).
      scriptOptions: { trigger: 'consent-trigger', bundle: false },
    })
  })

  it('is a no-op when the tenant has no pixel id', () => {
    setTenant({ tiktokPixelId: '' })

    setupTikTokPixelConsent()

    expect(scriptTikTokPixelMock).not.toHaveBeenCalled()
  })
})
