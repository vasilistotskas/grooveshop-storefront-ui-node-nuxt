import { describe, expect, it } from 'vitest'
import { builderMediaName } from '~/utils/builderMedia'

describe('builderMediaName', () => {
  it('is the file of the path media-stream serves', () => {
    expect(builderMediaName('media/shop_a/uploads/builder/hero.jpg')).toBe('hero.jpg')
  })

  it('reads an encoded name as it is written', () => {
    expect(builderMediaName('media/shop_a/uploads/builder/%CE%B2%CE%B9%CF%84%CF%81%CE%AF%CE%BD%CE%B1.webp')).toBe('βιτρίνα.webp')
  })

  it('leaves out the random part Django stores an upload under', () => {
    expect(builderMediaName('media/shop_a/uploads/builder/summer-hero-0123456789abcdef0123456789abcdef.jpg')).toBe('summer-hero.jpg')
    expect(builderMediaName('media/shop_a/uploads/builder/%CE%B2%CE%B9%CF%84%CF%81%CE%AF%CE%BD%CE%B1-0123456789abcdef0123456789abcdef.webp')).toBe('βιτρίνα.webp')
  })

  it.each([
    'summer-2026.jpg',
    'hero-0123456789abcdef.jpg',
    'hero-0123456789abcdef0123456789abcdef-wide.jpg',
    '0123456789abcdef0123456789abcdef.jpg',
  ])('keeps %s, which has no such part before its extension', (name) => {
    expect(builderMediaName(`media/shop_a/uploads/builder/${name}`)).toBe(name)
  })

  it('keeps a path with no folder whole', () => {
    expect(builderMediaName('hero.jpg')).toBe('hero.jpg')
  })
})
