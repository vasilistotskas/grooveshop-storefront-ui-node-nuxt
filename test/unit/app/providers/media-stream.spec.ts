/**
 * The Nuxt Image provider every `provider: 'mediaStream'` image goes
 * through. Its output is the image's URL at the edge, and media-stream keys
 * its cache on what it parses from that URL, so a change to it can send every
 * image on every store to the service again.
 */
import { describe, it, expect } from 'vitest'
import provider from '../../../../app/providers/media-stream'
import { MEDIA_STREAM_AVIF_QUALITY } from '../../../../shared/utils/mediaStream'

const BASE = 'https://assets.shop.test/media_stream-image'

type GetImage = (src: string, options: { modifiers: Record<string, unknown>, baseURL?: string }) => { url: string }
const getImage: GetImage = (src, options) => (provider() as unknown as { getImage: GetImage }).getImage(src, options)

describe('mediaStream provider', () => {
  it('fills every route segment from its defaults', () => {
    expect(getImage('media/acme/uploads/x.jpg', { modifiers: {}, baseURL: BASE }).url)
      .toBe(`${BASE}/media/acme/uploads/x.jpg/100/100/contain/entropy/transparent/0/100.avif`)
  })

  it('writes the modifiers it is given, normalising position and background', () => {
    const { url } = getImage('media/acme/uploads/x.jpg', {
      modifiers: { width: 440, height: 247, fit: 'cover', position: 'centre', background: 'white', trimThreshold: 5, quality: 90, format: 'webp' },
      baseURL: BASE,
    })

    expect(url).toBe(`${BASE}/media/acme/uploads/x.jpg/440/247/cover/center/%23FFFFFF/5/90.webp`)
  })

  it.each([
    ['black', '%23000000'],
    ['ffffff', '%23FFFFFF'],
    ['#abc', '%23AABBCC'],
    ['1a2', '%2311AA22'],
    ['#aBc123', '%23ABC123'],
    ['123abc80', '%23123ABC80'],
    ['#abcdef00', '%23ABCDEF00'],
    ['transparent', 'transparent'],
  ])('writes background %s as %s', (background, segment) => {
    expect(getImage('media/acme/uploads/x.jpg', { modifiers: { background }, baseURL: BASE }).url)
      .toBe(`${BASE}/media/acme/uploads/x.jpg/100/100/contain/entropy/${segment}/0/100.avif`)
  })

  it.each(['red', '12345', ''])('refuses invalid background "%s"', (background) => {
    expect(() => getImage('media/acme/uploads/x.jpg', { modifiers: { background }, baseURL: BASE }))
      .toThrow(new Error(`Invalid Media Stream background "${background}"`))
  })

  it.each([undefined, 60, 80, 90])('requests AVIF at the service ceiling whatever quality is asked (%s)', (quality) => {
    expect(getImage('media/acme/uploads/x.jpg', { modifiers: { width: 440, height: 247, quality, format: 'avif' }, baseURL: BASE }).url)
      .toBe(`${BASE}/media/acme/uploads/x.jpg/440/247/contain/entropy/transparent/0/${MEDIA_STREAM_AVIF_QUALITY}.avif`)
  })

  it('keeps the quality asked for WebP, JPEG and PNG, and defaults it to 80', () => {
    const url = (modifiers: Record<string, unknown>) => getImage('media/acme/uploads/x.jpg', { modifiers: { width: 100, height: 100, ...modifiers }, baseURL: BASE }).url

    expect(url({ format: 'webp', quality: 90 })).toMatch(/\/90\.webp$/)
    expect(url({ format: 'jpeg', quality: 60 })).toMatch(/\/60\.jpeg$/)
    expect(url({ format: 'png', quality: 75 })).toMatch(/\/75\.png$/)
    expect(url({ format: 'webp' })).toMatch(/\/80\.webp$/)
  })

  it('keeps a pre-absolutised source\'s own origin', () => {
    expect(getImage('https://assets.other.test/media_stream-image/media/acme/uploads/x.jpg', { modifiers: {}, baseURL: BASE }).url)
      .toBe('https://assets.other.test/media_stream-image/media/acme/uploads/x.jpg/100/100/contain/entropy/transparent/0/100.avif')
  })

  it('encodes a Greek filename once', () => {
    expect(getImage('media/acme/uploads/%CE%BA%CE%BB%CE%B9%CF%80.png', { modifiers: {}, baseURL: BASE }).url)
      .toBe(`${BASE}/media/acme/uploads/%CE%BA%CE%BB%CE%B9%CF%80.png/100/100/contain/entropy/transparent/0/100.avif`)
  })

  it('refuses a relative source with no base URL configured', () => {
    expect(() => getImage('media/acme/uploads/x.jpg', { modifiers: {} }))
      .toThrow('Media Stream base URL is not configured')
  })
})
