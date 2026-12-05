import { describe, expect, it } from 'vitest'
import type { ImageElement } from '~/composables/useImageElement'
import { imagePartAlt, imagePartShown } from '~/utils/builderImage'
import { makeResolvedAsset } from '~~/test/fixtures/media'

const DESK = makeResolvedAsset({ path: 'media/shop_a/uploads/builder/desk.jpg', alt: 'Desk' })
const PHONE = makeResolvedAsset({ path: 'media/shop_a/uploads/builder/phone.jpg', alt: 'Phone' })

const element = (overrides: Partial<ImageElement> = {}): ImageElement => ({
  slot: 'image',
  decorative: false,
  mark: {},
  ...overrides,
})

describe('imagePartShown', () => {
  it('picks mobileImage on a phone and image on a desk', () => {
    const part = element({ image: DESK, mobileImage: PHONE })

    expect(imagePartShown(part, true)).toBe(PHONE)
    expect(imagePartShown(part, false)).toBe(DESK)
  })

  it('falls back to image on a phone when mobileImage is absent or has no path', () => {
    expect(imagePartShown(element({ image: DESK }), true)).toBe(DESK)
    expect(imagePartShown(element({ image: DESK, mobileImage: makeResolvedAsset({ path: '' }) }), true)).toBe(DESK)
  })

  it('shows a phone-only picture on a phone and nothing on a desk', () => {
    const part = element({ mobileImage: PHONE })

    expect(imagePartShown(part, true)).toBe(PHONE)
    expect(imagePartShown(part, false)).toBeUndefined()
  })

  it('returns undefined when no element is given', () => {
    expect(imagePartShown(undefined, true)).toBeUndefined()
    expect(imagePartShown(undefined, false)).toBeUndefined()
  })
})

describe('imagePartAlt', () => {
  it('returns empty string for a decorative picture regardless of asset alt or fallback', () => {
    const part = element({ image: DESK, decorative: true })

    expect(imagePartAlt(part, DESK, 'Heading')).toBe('')
  })

  it('prefers the shown picture alt, then the desk picture alt, then the fallback', () => {
    const namelessPhone = makeResolvedAsset({ path: PHONE.path, alt: '' })
    const namelessDesk = makeResolvedAsset({ path: DESK.path, alt: '' })

    expect(imagePartAlt(element({ image: DESK, mobileImage: PHONE }), PHONE, 'Heading')).toBe('Phone')
    expect(imagePartAlt(element({ image: DESK, mobileImage: namelessPhone }), namelessPhone, 'Heading')).toBe('Desk')
    expect(imagePartAlt(element({ mobileImage: namelessPhone }), namelessPhone, 'Heading')).toBe('Heading')
    expect(imagePartAlt(element({ image: namelessDesk }), namelessDesk, 'Heading')).toBe('Heading')
  })
})
