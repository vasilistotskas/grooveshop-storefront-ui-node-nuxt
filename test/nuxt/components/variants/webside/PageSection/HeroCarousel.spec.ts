import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { makeResolvedImage } from '~~/test/fixtures/media'
import { setTenant } from '~~/test/helpers/tenant'
import HeroCarousel from '~/components/variants/webside/PageSection/HeroCarousel.vue'

const device = vi.hoisted(() => ({ mobile: { value: false } }))
mockNuxtImport('useDevice', () => () => ({ isMobileOrTablet: device.mobile }))

const PLATFORM_PATH = 'https://assets.platform.test/media_stream-image'
const LIBRARY_PATH = 'media/webside/uploads/builder/banner.png'
const DESK = ['media/webside/uploads/builder/desk-1.png', 'media/webside/uploads/builder/desk-2.png']
const PHONE = ['media/webside/uploads/builder/phone-1.png']

const mediaUrl = (path: string, width: number, height: number, base = PLATFORM_PATH) =>
  `${base}/${path}/${width}/${height}/cover/entropy/transparent/0/80.webp`
const deskUrl = (path: string, base = PLATFORM_PATH) => mediaUrl(path, 1194, 418, base)
const phoneUrl = (path: string, base = PLATFORM_PATH) => mediaUrl(path, 510, 638, base)

const mountCarousel = (props: Record<string, unknown>) => mountSuspended(HeroCarousel, { route: false, props })

describe('webside hero_carousel images', () => {
  beforeEach(() => {
    device.mobile.value = false
    useRuntimeConfig().public.mediaStreamPath = PLATFORM_PATH
    setTenant({ storeName: 'Webside', assetsDomain: '' })
  })

  it('draws a library image through the media service, never IPX, with the description of its asset', async () => {
    const wrapper = await mountCarousel({ artworks: [makeResolvedImage(LIBRARY_PATH, 'Η προσφορά της εβδομάδας')] })

    const img = wrapper.get('img')
    expect(img.attributes('src')).toBe(deskUrl(LIBRARY_PATH))
    expect(img.attributes('alt')).toBe('Η προσφορά της εβδομάδας')
  })

  it('draws a library image from the own assets domain of the store when it has one', async () => {
    setTenant({ storeName: 'Webside', assetsDomain: 'assets.webside.test' })
    const wrapper = await mountCarousel({ artworks: [makeResolvedImage(LIBRARY_PATH, 'Η προσφορά')] })

    expect(wrapper.get('img').attributes('src')).toBe(deskUrl(LIBRARY_PATH, 'https://assets.webside.test/media_stream-image'))
  })

  it('draws a linked library image through the media service too', async () => {
    const wrapper = await mountCarousel({ artworks: [makeResolvedImage(LIBRARY_PATH, 'Η προσφορά')], link: '/products' })

    const img = wrapper.get('a[href="/products"] img')
    expect(img.attributes('src')).toBe(deskUrl(LIBRARY_PATH))
    expect(img.attributes('alt')).toBe('Η προσφορά')
  })

  it('names a library image with no description of its own by the store', async () => {
    const wrapper = await mountCarousel({ artworks: [makeResolvedImage(LIBRARY_PATH)] })

    expect(wrapper.get('img').attributes('alt')).toBe('Webside')
  })

  it('draws the artworks on a desk', async () => {
    const wrapper = await mountCarousel({ artworks: DESK.map(path => makeResolvedImage(path)), mobileArtworks: PHONE.map(path => makeResolvedImage(path)) })

    expect(wrapper.findAll('img').map(img => img.attributes('src'))).toEqual(DESK.map(path => deskUrl(path)))
  })

  it('draws the phone artworks instead, all of them, on a phone', async () => {
    device.mobile.value = true
    const wrapper = await mountCarousel({ artworks: DESK.map(path => makeResolvedImage(path)), mobileArtworks: PHONE.map(path => makeResolvedImage(path)) })

    expect(wrapper.findAll('img').map(img => img.attributes('src'))).toEqual(PHONE.map(path => phoneUrl(path)))
  })

  it('draws the desk artworks on a phone that has none of its own', async () => {
    device.mobile.value = true
    const wrapper = await mountCarousel({ artworks: DESK.map(path => makeResolvedImage(path)) })

    expect(wrapper.findAll('img').map(img => img.attributes('src'))).toEqual(DESK.map(path => phoneUrl(path)))
  })

  it('links the artwork it draws when the layout gives a link', async () => {
    const wrapper = await mountCarousel({ artworks: [makeResolvedImage(DESK[0]!)], link: '/products' })

    expect(wrapper.get('a[href="/products"] img').attributes('src')).toBe(deskUrl(DESK[0]!))
  })

  it('draws nothing when every artwork is gone, and does not let a gone first one hide the rest', async () => {
    const none = await mountCarousel({ artworks: [{ status: 'missing' }, { status: 'failed' }], link: '/products' })
    const rest = await mountCarousel({ artworks: [{ status: 'missing' }, makeResolvedImage(DESK[0]!), makeResolvedImage(DESK[1]!)] })

    expect(none.text().trim()).toBe('')
    expect(none.find('img').exists()).toBe(false)
    expect(none.find('a').exists()).toBe(false)
    expect(rest.findAll('img').map(img => img.attributes('src'))).toEqual(DESK.map(path => deskUrl(path)))
  })

  it('draws the desk artworks on a phone whose own are all gone', async () => {
    device.mobile.value = true
    const wrapper = await mountCarousel({ artworks: DESK.map(path => makeResolvedImage(path)), mobileArtworks: [{ status: 'missing' }] })

    expect(wrapper.findAll('img').map(img => img.attributes('src'))).toEqual(DESK.map(path => phoneUrl(path)))
  })

  it('draws nothing for an artwork that is gone', async () => {
    const wrapper = await mountCarousel({ artworks: [{ status: 'missing' }, makeResolvedImage(DESK[1]!)] })

    expect(wrapper.findAll('img').map(img => img.attributes('src'))).toEqual([deskUrl(DESK[1]!)])
  })
})
