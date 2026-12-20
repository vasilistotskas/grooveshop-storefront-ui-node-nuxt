/**
 * The consent-gated services a store has provisioned, by name, each with the
 * consent categories that load it: the one answer to "does this store use
 * anything optional". The cookie banner, its preferences and the footer's
 * cookie entry read it (`useTenantStore().optionalServices`), and so does the
 * cookie plugin, which decides from it whether a saved decision covers the
 * store as it is now (`runtime/cookies/plugin.ts`).
 *
 * A store with none sets no optional cookie or storage and loads no
 * third-party script, so there is nothing to ask. Each name here is a service
 * `setups.ts` registers behind consent. Google's one tag serves GA4 and Ads and
 * loads once EITHER `analytics_storage` or `ad_storage` is granted
 * (`setupGoogleAnalyticsConsent`), so both of its services list both. A store
 * with no resolved tenant has none.
 */
export type OptionalServiceConfig = Pick<
  TenantConfig,
  | 'gaTrackingId'
  | 'googleAdsConversionId'
  | 'metaPixelId'
  | 'tiktokPixelId'
  | 'openaiPixelId'
  | 'clarityProjectId'
>

export interface OptionalService {
  name: string
  loadedBy: readonly string[]
}

export function optionalServiceTable(tenant: OptionalServiceConfig | null | undefined): OptionalService[] {
  if (!tenant) return []
  return [
    { name: 'Google Analytics', id: tenant.gaTrackingId, loadedBy: ['analytics_storage', 'ad_storage'] },
    { name: 'Google Ads', id: tenant.googleAdsConversionId, loadedBy: ['analytics_storage', 'ad_storage'] },
    { name: 'Meta', id: tenant.metaPixelId, loadedBy: ['ad_storage'] },
    { name: 'TikTok', id: tenant.tiktokPixelId, loadedBy: ['ad_storage'] },
    { name: 'OpenAI', id: tenant.openaiPixelId, loadedBy: ['ad_storage'] },
    { name: 'Microsoft Clarity', id: tenant.clarityProjectId, loadedBy: ['analytics_storage'] },
  ]
    .filter(service => service.id)
    .map(({ name, loadedBy }) => ({ name, loadedBy }))
}

export const optionalServiceNames = (tenant: OptionalServiceConfig | null | undefined) =>
  optionalServiceTable(tenant).map(service => service.name)
