import { describe, it, expect } from 'vitest'
import {
  buildMediaStreamImageUrl,
  extractMediaStreamPath,
  mediaStreamBaseUrl,
  mediaStreamSourcePath,
  MEDIA_STREAM_AVIF_QUALITY,
  SEARCH_IMAGE_VARIANT,
} from '~~/shared/utils/mediaStream'
import type { MediaStreamVariant } from '~~/shared/utils/mediaStream'

const BASE = 'https://assets.shop.test/media_stream-image'
const VARIANT: MediaStreamVariant = {
  width: 440,
  height: 247,
  fit: 'cover',
  position: 'attention',
  background: 'transparent',
  trimThreshold: 0,
  quality: 80,
  format: 'webp',
}

describe('mediaStreamBaseUrl', () => {
  it('serves a store from its own assets domain, on the service\'s path', () => {
    expect(mediaStreamBaseUrl('assets.shop.test', 'https://assets.platform.test/media_stream-image'))
      .toBe('https://assets.shop.test/media_stream-image')
  })

  it.each([['empty', ''], ['null', null], ['missing', undefined]])(
    'falls back to the configured platform URL when the assets domain is %s',
    (_case, domain) => {
      expect(mediaStreamBaseUrl(domain, 'https://assets.platform.test/media_stream-image'))
        .toBe('https://assets.platform.test/media_stream-image')
    },
  )

  it('is empty when nothing is configured', () => {
    expect(mediaStreamBaseUrl(undefined, undefined)).toBe('')
  })
})

describe('extractMediaStreamPath', () => {
  it('keeps only the path of a full URL', () => {
    expect(extractMediaStreamPath('http://localhost:3003/media_stream-image')).toBe('/media_stream-image')
  })

  it('defaults to the service\'s route', () => {
    expect(extractMediaStreamPath(undefined)).toBe('/media_stream-image')
  })
})

describe('buildMediaStreamImageUrl', () => {
  it('writes every segment the service\'s route requires', () => {
    expect(buildMediaStreamImageUrl(BASE, 'media/acme/uploads/products/x.jpg', VARIANT))
      .toBe(`${BASE}/media/acme/uploads/products/x.jpg/440/247/cover/attention/transparent/0/80.webp`)
  })

  it.each([60, 80, 90])('writes the service ceiling for AVIF, not the %s the variant names', (quality) => {
    expect(buildMediaStreamImageUrl(BASE, 'media/acme/uploads/x.jpg', { ...VARIANT, quality, format: 'avif' }))
      .toBe(`${BASE}/media/acme/uploads/x.jpg/440/247/cover/attention/transparent/0/${MEDIA_STREAM_AVIF_QUALITY}.avif`)
    expect(MEDIA_STREAM_AVIF_QUALITY).toBe(100)
  })

  it('keeps the quality of the variant for every other format', () => {
    expect(buildMediaStreamImageUrl(BASE, 'media/acme/uploads/x.jpg', { ...VARIANT, quality: 85, format: 'jpeg' })).toMatch(/\/85\.jpeg$/)
  })

  it('encodes a Greek filename once, whether it arrives raw or already encoded', () => {
    const expected = `${BASE}/media/acme/uploads/products/%CE%BA%CE%BB%CE%B9%CF%80.png/440/247/cover/attention/transparent/0/80.webp`

    expect(buildMediaStreamImageUrl(BASE, 'media/acme/uploads/products/κλιπ.png', VARIANT)).toBe(expected)
    expect(buildMediaStreamImageUrl(BASE, 'media/acme/uploads/products/%CE%BA%CE%BB%CE%B9%CF%80.png', VARIANT)).toBe(expected)
  })

  it('keeps an absolute source\'s own origin and ignores the base', () => {
    expect(buildMediaStreamImageUrl(BASE, 'https://assets.other.test/media_stream-image/media/acme/uploads/x.jpg', VARIANT))
      .toBe('https://assets.other.test/media_stream-image/media/acme/uploads/x.jpg/440/247/cover/attention/transparent/0/80.webp')
  })

  it('builds a root-relative URL when the base has no origin', () => {
    expect(buildMediaStreamImageUrl('/media_stream-image', 'media/acme/uploads/x.jpg', VARIANT))
      .toBe('/media_stream-image/media/acme/uploads/x.jpg/440/247/cover/attention/transparent/0/80.webp')
  })

  // Every producer routes through the builder (the provider, the search,
  // feed and poster variants, rich-text images), so a variant written with a
  // bare hex, the shape of #725, still reaches the service with its '#'.
  it.each(['#123ABC', '#123abc', '123ABC'])('writes background %s as %%23123ABC and preserves the source path', (background) => {
    const path = '/media/acme/uploads/x.jpg'
    const url = buildMediaStreamImageUrl(BASE, path, { ...VARIANT, background })

    expect(url).toBe(`${BASE}${path}/440/247/cover/attention/%23123ABC/0/80.webp`)
    expect(mediaStreamSourcePath(url, BASE)).toBe(path)
  })

  it.each(['red', '%23123ABC', ''])('refuses a variant whose background the service would read as white: "%s"', (background) => {
    expect(() => buildMediaStreamImageUrl(BASE, '/media/acme/uploads/x.jpg', { ...VARIANT, background }))
      .toThrow(new Error(`Invalid Media Stream background "${background}"`))
  })

  it('writes string modifiers as given', () => {
    expect(buildMediaStreamImageUrl(BASE, 'media/acme/uploads/x.jpg', { ...VARIANT, width: '300', quality: '85' }))
      .toBe(`${BASE}/media/acme/uploads/x.jpg/300/247/cover/attention/transparent/0/85.webp`)
  })
})

describe('SEARCH_IMAGE_VARIANT', () => {
  // Byte-for-byte the agent gateway's FEED_IMAGE_URL_TEMPLATE suffix, so the
  // sitemap and the Google / Meta feeds name each product image by one URL.
  it('matches the catalogue feeds\' image variant', () => {
    expect(buildMediaStreamImageUrl(BASE, 'media/acme/uploads/x.jpg', SEARCH_IMAGE_VARIANT))
      .toBe(`${BASE}/media/acme/uploads/x.jpg/1000/1000/contain/center/%23FFFFFF/5/85.jpeg`)
  })
})

describe('mediaStreamSourcePath', () => {
  it('reads back the image path a rendition URL was built from', () => {
    const path = '/media/blog/Διάγραμμα ροής.png'
    expect(mediaStreamSourcePath(buildMediaStreamImageUrl(BASE, path, VARIANT), BASE))
      .toBe('/media/blog/%CE%94%CE%B9%CE%AC%CE%B3%CF%81%CE%B1%CE%BC%CE%BC%CE%B1%20%CF%81%CE%BF%CE%AE%CF%82.png')
  })

  it('answers nothing for a URL that is not a rendition on that base', () => {
    expect(mediaStreamSourcePath('https://elsewhere.test/media/blog/chart.png', BASE)).toBeUndefined()
    expect(mediaStreamSourcePath(`${BASE}/440/247/cover/attention/transparent/0/80.webp`, BASE)).toBeUndefined()
  })
})
