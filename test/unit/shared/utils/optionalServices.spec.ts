import { describe, expect, it } from 'vitest'
import { optionalServiceNames, optionalServiceTable } from '~~/shared/utils/optionalServices'

const NONE = { gaTrackingId: '', googleAdsConversionId: '', metaPixelId: '', tiktokPixelId: '', openaiPixelId: '', clarityProjectId: '' }

describe('optionalServiceTable', () => {
  it('lists nothing for a store with no resolved tenant', () => {
    expect(optionalServiceTable(null)).toEqual([])
    expect(optionalServiceTable(undefined)).toEqual([])
  })

  it('lists nothing for a tenant with no provisioned service, an absent id included', () => {
    expect(optionalServiceTable(NONE)).toEqual([])
    expect(optionalServiceTable({ ...NONE, openaiPixelId: undefined, clarityProjectId: undefined })).toEqual([])
  })

  it('lists each provisioned service with the categories that load it, in the banner\'s order', () => {
    expect(optionalServiceTable({ ...NONE, gaTrackingId: 'G-1', googleAdsConversionId: 'AW-1', metaPixelId: '1', clarityProjectId: 'c' })).toEqual([
      { name: 'Google Analytics', loadedBy: ['analytics_storage', 'ad_storage'] },
      { name: 'Google Ads', loadedBy: ['analytics_storage', 'ad_storage'] },
      { name: 'Meta', loadedBy: ['ad_storage'] },
      { name: 'Microsoft Clarity', loadedBy: ['analytics_storage'] },
    ])
  })
})

describe('optionalServiceNames', () => {
  it('names the provisioned services only', () => {
    expect(optionalServiceNames({ ...NONE, tiktokPixelId: 'T', openaiPixelId: 'O' })).toEqual(['TikTok', 'OpenAI'])
  })
})
