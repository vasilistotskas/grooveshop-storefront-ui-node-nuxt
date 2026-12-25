import { describe, it, expect, beforeEach, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import type { ResolvedImage } from '~~/shared/types/builderData'
import { makeResolvedImage } from '~~/test/fixtures/media'
import { setTenant } from '~~/test/helpers/tenant'
import PictureCarousel from '~/components/variants/webside/PictureCarousel.vue'

const device = vi.hoisted(() => ({ mobile: { value: false } }))
const media = vi.hoisted(() => ({ hover: false }))
mockNuxtImport('useMediaQuery', () => (query: string) => ref(query.includes('hover') && media.hover))
mockNuxtImport('useDevice', () => () => ({ isMobileOrTablet: device.mobile }))

const PLATFORM_PATH = 'https://assets.platform.test/media_stream-image'
const LIBRARY_PATH = 'media/webside/uploads/builder/banner.png'
const DESK = ['media/webside/uploads/builder/desk-1.png', 'media/webside/uploads/builder/desk-2.png']
const PHONE = ['media/webside/uploads/builder/phone-1.png']

const mediaUrl = (path: string, width: number, height: number, base = PLATFORM_PATH) =>
  `${base}/${path}/${width}/${height}/cover/entropy/transparent/0/80.webp`
const deskUrl = (path: string, base = PLATFORM_PATH) => mediaUrl(path, 1194, 418, base)
const phoneUrl = (path: string, base = PLATFORM_PATH) => mediaUrl(path, 510, 638, base)

/** Slides of a picture alone: the desk's, a phone's own at the same place, and where they lead. */
const slidesOf = (desk: (ResolvedImage | undefined)[], phone: (ResolvedImage | undefined)[] = [], to?: string): HeroSlide[] =>
  Array.from({ length: Math.max(desk.length, phone.length) }, (_, index) => ({ image: { image: desk[index], mobileImage: phone[index] }, primaryButton: { to } }))

const mountCarousel = (slides: HeroSlide[], props: Partial<HeroSlidesInput> = {}) => mountSuspended(PictureCarousel, { route: false, props: { slides, ...props } })

/** The carousel of pictures webside's design draws for a hero whose slides have no words (`picture_carousel`). */
describe('webside\'s picture carousel', () => {
  beforeEach(() => {
    device.mobile.value = false
    media.hover = false
    useRuntimeConfig().public.mediaStreamPath = PLATFORM_PATH
    setTenant({ storeName: 'Webside', assetsDomain: '' })
  })

  it('draws a library image through the media service, never IPX, with the description of its asset', async () => {
    const wrapper = await mountCarousel(slidesOf([makeResolvedImage(LIBRARY_PATH, 'Η προσφορά της εβδομάδας')]))

    const img = wrapper.get('img')
    expect(img.attributes('src')).toBe(deskUrl(LIBRARY_PATH))
    expect(img.attributes('alt')).toBe('Η προσφορά της εβδομάδας')
  })

  it('draws a library image from the own assets domain of the store when it has one', async () => {
    setTenant({ storeName: 'Webside', assetsDomain: 'assets.webside.test' })
    const wrapper = await mountCarousel(slidesOf([makeResolvedImage(LIBRARY_PATH, 'Η προσφορά')]))

    expect(wrapper.get('img').attributes('src')).toBe(deskUrl(LIBRARY_PATH, 'https://assets.webside.test/media_stream-image'))
  })

  it('draws a linked library image through the media service too', async () => {
    const wrapper = await mountCarousel(slidesOf([makeResolvedImage(LIBRARY_PATH, 'Η προσφορά')], [], '/products'))

    const img = wrapper.get('a[href="/products"] img')
    expect(img.attributes('src')).toBe(deskUrl(LIBRARY_PATH))
    expect(img.attributes('alt')).toBe('Η προσφορά')
  })

  it('names a library image with no description of its own by the store', async () => {
    const wrapper = await mountCarousel(slidesOf([makeResolvedImage(LIBRARY_PATH)]))

    expect(wrapper.get('img').attributes('alt')).toBe('Webside')
  })

  it('draws the artworks on a desk', async () => {
    const wrapper = await mountCarousel(slidesOf(DESK.map(path => makeResolvedImage(path)), PHONE.map(path => makeResolvedImage(path))))

    expect(wrapper.findAll('img').map(img => img.attributes('src'))).toEqual(DESK.map(path => deskUrl(path)))
  })

  it('draws the phone\'s own picture on a phone, and the desk\'s where a slide has none', async () => {
    device.mobile.value = true
    const wrapper = await mountCarousel(slidesOf(DESK.map(path => makeResolvedImage(path)), PHONE.map(path => makeResolvedImage(path))))

    expect(wrapper.findAll('img').map(img => img.attributes('src'))).toEqual([phoneUrl(PHONE[0]!), phoneUrl(DESK[1]!)])
  })

  it('draws the desk artworks on a phone that has none of its own', async () => {
    device.mobile.value = true
    const wrapper = await mountCarousel(slidesOf(DESK.map(path => makeResolvedImage(path))))

    expect(wrapper.findAll('img').map(img => img.attributes('src'))).toEqual(DESK.map(path => phoneUrl(path)))
  })

  it('links the artwork it draws when the layout gives a link', async () => {
    const wrapper = await mountCarousel(slidesOf([makeResolvedImage(DESK[0]!)], [], '/products'))

    expect(wrapper.get('a[href="/products"] img').attributes('src')).toBe(deskUrl(DESK[0]!))
  })

  it('draws nothing when every artwork is gone, and does not let a gone first one hide the rest', async () => {
    const none = await mountCarousel(slidesOf([{ status: 'missing' }, { status: 'failed' }], [], '/products'))
    const rest = await mountCarousel(slidesOf([{ status: 'missing' }, makeResolvedImage(DESK[0]!), makeResolvedImage(DESK[1]!)]))

    expect(none.text().trim()).toBe('')
    expect(none.find('img').exists()).toBe(false)
    expect(none.find('a').exists()).toBe(false)
    expect(rest.findAll('img').map(img => img.attributes('src'))).toEqual(DESK.map(path => deskUrl(path)))
  })

  it('draws the desk artworks on a phone whose own are all gone', async () => {
    device.mobile.value = true
    const wrapper = await mountCarousel(slidesOf(DESK.map(path => makeResolvedImage(path)), [{ status: 'missing' }]))

    expect(wrapper.findAll('img').map(img => img.attributes('src'))).toEqual(DESK.map(path => phoneUrl(path)))
  })

  it('draws nothing for an artwork that is gone', async () => {
    const wrapper = await mountCarousel(slidesOf([{ status: 'missing' }, makeResolvedImage(DESK[1]!)]))

    expect(wrapper.findAll('img').map(img => img.attributes('src'))).toEqual([deskUrl(DESK[1]!)])
  })

  it('names a decorative picture by nothing', async () => {
    const wrapper = await mountCarousel([{ image: { image: makeResolvedImage(LIBRARY_PATH, 'Η προσφορά'), decorative: true } }])

    expect(wrapper.get('img').attributes('alt')).toBe('')
  })

  it.each([['a linked', '/products'], ['an unlinked', undefined]])('marks %s slide and its picture apart on the editor\'s canvas', async (_name, to) => {
    const slides = [{ nodeId: 'slide', image: { nodeId: 'slide-image', image: makeResolvedImage(LIBRARY_PATH) }, primaryButton: { to } }]
    const wrapper = await mountSuspended(defineComponent({
      setup() {
        provideBuilderMark()
        return () => h(PictureCarousel, { slides })
      },
    }), { route: false })

    expect(wrapper.findAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).map(mark => mark.attributes(BUILDER_CANVAS_NODE_ATTRIBUTE))).toEqual(['slide', 'slide-image'])
  })

  it.each([[6000, { delay: 6000, stopOnMouseEnter: true, stopOnInteraction: true }], [undefined, false]])('moves on its own only when the section asks for it (%s)', async (autoplayMs, autoplay) => {
    media.hover = true
    const wrapper = await mountCarousel(slidesOf([makeResolvedImage(LIBRARY_PATH)]), { autoplayMs })

    expect(wrapper.findComponent({ name: 'UCarousel' }).props('autoplay')).toEqual(autoplay)
  })

  it('follows each slide to its own destination, in the page\'s language', async () => {
    const wrapper = await mountCarousel([...slidesOf([makeResolvedImage(DESK[0]!)], [], '/offers'), ...slidesOf([makeResolvedImage(DESK[1]!)], [], 'https://example.org/')])

    expect(wrapper.findAll('a').map(a => a.attributes('href'))).toEqual(['/offers', 'https://example.org/'])
  })

  it.each([
    ['banner', false, [1194, 597]],
    ['banner', true, [510, 287]],
    ['square', false, [1194, 1194]],
  ] as const)('cuts a %s picture to its shape (on a phone: %s)', async (aspect, mobile, [width, height]) => {
    device.mobile.value = mobile
    const wrapper = await mountCarousel(slidesOf([makeResolvedImage(DESK[0]!)]), { aspect })

    expect(wrapper.get('img').attributes('src')).toBe(mediaUrl(DESK[0]!, width, height))
  })
})
