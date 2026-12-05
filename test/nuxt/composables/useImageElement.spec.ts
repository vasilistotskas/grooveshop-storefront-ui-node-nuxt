import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { makeResolvedAsset } from '~~/test/fixtures/media'

const DESK = makeResolvedAsset({ path: 'media/shop_a/uploads/builder/desk.jpg', width: 1200, height: 600, alt: 'Desktop' })
const PHONE = makeResolvedAsset({ path: 'media/shop_a/uploads/builder/phone.jpg', width: 600, height: 600, alt: 'Phone' })

async function readImage(part: ImageElementProps | undefined, sectionId?: string): Promise<ImageElement | undefined> {
  let result: ImageElement | undefined
  const Reader = defineComponent({
    setup() {
      const read = useImageElement()
      result = read('image', part)
      return () => h('div')
    },
  })
  const Host = defineComponent({
    setup() {
      if (sectionId) provideCanvasSectionId(sectionId)
      return () => h(Reader)
    },
  })
  await mountSuspended(Host, { route: false })
  return result
}

describe('useImageElement', () => {
  it('returns undefined for a hidden part', async () => {
    expect(await readImage(undefined)).toBeUndefined()
  })

  it.each([
    ['absent', {}],
    ['missing', { image: { status: 'missing' } as ResolvedImage }],
    ['failed', { image: { status: 'failed' } as ResolvedImage }],
    ['both unavailable', { image: { status: 'missing' } as ResolvedImage, mobileImage: { status: 'failed' } as ResolvedImage }],
  ])('returns undefined when neither picture is ready (%s)', async (_case, part) => {
    expect(await readImage(part)).toBeUndefined()
  })

  it.each([
    ['absent', { mobileImage: { status: 'ok', value: PHONE } as ResolvedImage }],
    ['missing', { image: { status: 'missing' } as ResolvedImage, mobileImage: { status: 'ok', value: PHONE } as ResolvedImage }],
  ])('keeps a phone-only picture when the desktop picture is %s', async (_case, part) => {
    expect(await readImage(part)).toStrictEqual({
      slot: 'image',
      mobileImage: PHONE,
      decorative: false,
      mark: {},
    })
  })

  it('returns the ready picture with defaults off the canvas', async () => {
    expect(await readImage({ image: { status: 'ok', value: DESK } })).toStrictEqual({
      slot: 'image',
      image: DESK,
      decorative: false,
      mark: {},
    })
  })

  it('includes a ready mobileImage and omits one that is not ready', async () => {
    const withMobile = await readImage({
      image: { status: 'ok', value: DESK },
      mobileImage: { status: 'ok', value: PHONE },
      decorative: true,
    })
    const missingMobile = await readImage({
      image: { status: 'ok', value: DESK },
      mobileImage: { status: 'missing' },
    })

    expect(withMobile).toStrictEqual({
      slot: 'image',
      image: DESK,
      mobileImage: PHONE,
      decorative: true,
      mark: {},
    })
    expect(missingMobile).toStrictEqual({
      slot: 'image',
      image: DESK,
      decorative: false,
      mark: {},
    })
  })

  it('resolves store paths and keeps external links verbatim', async () => {
    const internal = await readImage({ image: { status: 'ok', value: DESK }, link: '/offers?tag=hot#top' })
    const external = await readImage({ image: { status: 'ok', value: DESK }, link: 'https://partner.example/offer' })

    expect(internal?.link).toBe('/offers?tag=hot#top')
    expect(external?.link).toBe('https://partner.example/offer')
  })

  it('attaches the canvas mark only inside a canvas section', async () => {
    const onCanvas = await readImage({ image: { status: 'ok', value: DESK } }, 'hero')
    const offCanvas = await readImage({ image: { status: 'ok', value: DESK } })

    expect(onCanvas?.mark).toStrictEqual({ [BUILDER_CANVAS_NODE_ATTRIBUTE]: 'hero-image' })
    expect(offCanvas?.mark).toStrictEqual({})
  })
})
